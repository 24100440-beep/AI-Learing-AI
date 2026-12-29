const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomBytes } = require('node:crypto');
const argon2 = require('argon2');
const jwt = require('jsonwebtoken');

process.env.DEMO_AUTH = 'false';
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.JWT_EXPIRES_IN = '1h';

const user = { id: 42, full_name: 'An', email: 'an@example.test', role: 'student' };
const password = randomBytes(16).toString('hex');
let hash;
let server;
let origin;

// Chạy cả Controller, Service và Model, chỉ thay thế truy vấn MySQL.
const db = require('../db');
let version = 0;
db.query = async (sql, [value, expectedVersion]) => {
  if (sql.includes('WHERE email = ?')) {
    return [value === user.email ? [{ ...user, password_hash: hash, token_version: version }] : []];
  }
  if (sql.startsWith('UPDATE users SET token_version')) {
    assert.deepEqual([value, expectedVersion], [user.id, version]);
    version++;
    return [{ affectedRows: 1 }];
  }
  assert.match(sql, /FROM users WHERE id = \?/);
  return [value === user.id && expectedVersion === version ? [user] : []];
};
const app = require('../index');

before(async () => {
  hash = await argon2.hash(password);
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = 'http://127.0.0.1:' + server.address().port;
});

after(() => server?.close());

async function postAuth(action, body) {
  return fetch(origin + '/api/auth/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function login(body) {
  return postAuth('login', body);
}

function getMe(token) {
  return fetch(origin + '/api/auth/me', {
    headers: token ? { Authorization: 'Bearer ' + token } : {},
  });
}

test('Đăng ký nhận fullName, chuẩn hóa email và lưu mật khẩu đã băm', async (t) => {
  const insert = t.mock.method(db, 'query', async () => [{ insertId: 73 }]);
  const response = await postAuth('register', {
    fullName: '  Nguyễn Văn An  ',
    email: ' AN@example.test ',
    password,
  });
  assert.equal(response.status, 201);
  assert.equal((await response.json()).id, 73);
  assert.equal(insert.mock.callCount(), 1);
  const [sql, [name, email, passwordHash]] = insert.mock.calls[0].arguments;
  assert.match(sql, /INSERT INTO users \(full_name, email, password_hash\)/);
  assert.equal(name, 'Nguyễn Văn An');
  assert.equal(email, 'an@example.test');
  assert.equal(await argon2.verify(passwordHash, password), true);
});

test('Đăng ký thiếu trường hoặc mật khẩu quá ngắn trả 400 trước khi truy vấn', async (t) => {
  const query = t.mock.method(db, 'query');
  const missing = await postAuth('register', { email: user.email, password });
  const short = await postAuth('register', { fullName: 'An', email: user.email, password: 'short' });
  assert.equal(missing.status, 400);
  assert.equal(short.status, 400);
  assert.equal(query.mock.callCount(), 0);
});

test('Đăng nhập cấp JWT và /me trả về đúng người dùng, không lộ mật khẩu', async () => {
  const response = await login({ email: ' AN@example.test ', password });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.deepEqual(data.user, user);
  const claims = jwt.verify(data.token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  assert.equal(claims.userId, user.id);
  assert.equal(claims.exp - claims.iat, 3600);

  const me = await getMe(data.token);
  assert.equal(me.status, 200);
  assert.deepEqual(await me.json(), { user });
});

test('Dữ liệu trống trả 400, sai mật khẩu hoặc email chưa đăng ký trả 401', async () => {
  assert.equal((await login({ email: '  ', password })).status, 400);
  assert.equal((await login({ email: user.email })).status, 400);
  const wrong = await login({ email: user.email, password: 'wrong' });
  const unknown = await login({ email: 'other@example.test', password });
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.deepEqual(await wrong.json(), await unknown.json());
});

test('Thiếu JWT, JWT hết hạn hoặc tài khoản đã xóa đều trả 401', async () => {
  assert.equal((await getMe()).status, 401);
  const expired = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: -60 });
  assert.equal((await getMe(expired)).status, 401);
  const deleted = jwt.sign({ userId: 99 }, process.env.JWT_SECRET, { expiresIn: '1m' });
  assert.equal((await getMe(deleted)).status, 401);
  const documents = await fetch(origin + '/api/documents', { headers: { 'x-user-id': '1' } });
  assert.equal(documents.status, 401);
});

test('JWT hợp lệ nhưng truy vấn thất bại trả 500 và ẩn lỗi nội bộ', async (t) => {
  const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: '1m' });
  const message = 'Test database connection failed';
  t.mock.method(console, 'error', () => {});
  t.mock.method(db, 'query', async () => { throw new Error(message); });
  const response = await getMe(token);
  assert.equal(response.status, 500);
  assert.equal((await response.text()).includes(message), false);
});

test('Đăng xuất thu hồi JWT cũ ở cả /me và tài liệu, đăng nhập lại tạo phiên mới', async () => {
  const logout = (token) => fetch(origin + '/api/auth/logout', {
    method: 'POST', headers: token ? { Authorization: 'Bearer ' + token } : {},
  });
  assert.equal((await logout()).status, 401);
  const credentials = { email: user.email, password };
  const { token } = await (await login(credentials)).json();
  const legacy = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: '1m' });
  assert.equal((await getMe(legacy)).status, 200);
  assert.equal((await logout(token)).status, 204);
  assert.equal((await getMe(legacy)).status, 401);
  assert.equal((await getMe(token)).status, 401);
  const files = await fetch(origin + '/api/documents', { headers: { Authorization: 'Bearer ' + token } });
  assert.equal(files.status, 401);
  const next = await (await login(credentials)).json();
  assert.equal((await logout(token)).status, 401);
  assert.equal((await getMe(next.token)).status, 200);
});

test('Sổ và ghi chú luôn kiểm tra xác thực và quyền sở hữu', async (t) => {
  const route = origin + '/api/notebooks/17/notes';
  assert.equal((await fetch(route)).status, 401);
  const { token } = await (await login({ email: user.email, password })).json();
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  const query = t.mock.method(db, 'query', async (sql, values) => {
    if (sql.includes('FROM users')) return [[user]];
    assert.match(sql, /FROM notebooks WHERE id = \? AND owner_id = \? AND deleted_at IS NULL/);
    assert.deepEqual(values, [17, user.id]);
    return [[]];
  });
  assert.equal((await fetch(route, { headers })).status, 404);
  const body = JSON.stringify({ title: 'Ghi chú', content: 'Nội dung', userId: 99 });
  assert.equal((await fetch(route, { method: 'POST', headers, body })).status, 404);
  assert.equal(query.mock.callCount(), 4);
});
