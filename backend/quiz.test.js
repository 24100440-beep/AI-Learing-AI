const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const db = require('./db');
const service = require('./services/quiz');

const questions = [0, 1, 2].map(correct => ({
  question: 'Câu ' + correct, options: ['A', 'B', 'C', 'D'], correct, explanation: 'Lý do',
}));

test('Kiểm tra cấu trúc đề', () => {
  const parse = items => service.parseQuiz(JSON.stringify(items), 3);
  assert.deepEqual(parse(questions), questions);
  for (const patch of [{ correct: 4 }, { options: ['A','a','B','C'] }, { explanation: '' }, questions[1]]) {
    assert.throws(() => parse([{ ...questions[0], ...patch }, ...questions.slice(1)]), { statusCode: 502 });
  }
  assert.throws(() => parse([]));
  assert.throws(() => service.parseQuiz('bad', 3));
});

test('Chấm bài và từ chối đáp án thiếu hoặc ngoài phạm vi', () => {
  assert.equal(service.grade(questions, [3,3,3]), 0);
  for (const answers of [[1], [0,1,4], [0,null,2]]) {
    assert.throws(() => service.grade(questions, answers), { statusCode: 400 });
  }
});

test('Tạo đề, ẩn đáp án, chấm một lần và xem lịch sử với dữ liệu giả lập', async t => {
  const generate = t.mock.method(service, 'generateQuiz', async () => ({ questions }));
  let saved = false;
  t.mock.method(db, 'query', async (sql, params) => {
    if (sql.includes('FROM documents')) return [[{ id: 1, user_id: 1, extracted_text: 'abc' }]];
    if (sql.startsWith('INSERT')) return [{ insertId: 7 }];
    if (sql.includes('WHERE id=? AND user_id=?') && sql.startsWith('SELECT')) {
      return [params[1] === 1 ? [{ id: 7, questions, score: saved ? 2 : null,
        answers: saved ? [0,1,3] : null }] : []];
    }
    if (sql.includes('COUNT(*)')) return [[{ total: 1, completed: 1, answered: 3, correct: 2 }]];
    if (sql.startsWith('DELETE')) return [{ affectedRows: params[1] === 1 ? 1 : 0 }];
    if (sql.startsWith('UPDATE')) {
      const affectedRows = saved ? 0 : 1;
      saved = true;
      return [{ affectedRows }];
    }
    return [[{ score: 2 }]];
  });
  const app = express();
  app.use(express.json(), (req, res, next) => {
    req.user = { id: Number(req.headers.user) };
    next();
  });
  app.use('/quizzes', require('./routes/quizzes'));
  app.use((err, req, res, next) => res.status(err.statusCode || 500).json({ error: err.message }));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await require('node:events').once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/quizzes';
  const post = (path, body, user = 1) => fetch(url + path, {
    method: 'POST', headers: { user, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  assert.equal((await post('', { topic: '   ' })).status, 400);
  assert.equal((await post('', { topic: 'abc', difficulty: 'bad' })).status, 400);
  assert.equal((await post('', { documentId: 1 }, 2)).status, 403);
  for (const difficulty of ['basic', 'medium', 'advanced']) {
    assert.equal((await post('', { topic: 'Địa lý', difficulty, count: 3 })).status, 201);
    assert.deepEqual(generate.mock.calls.at(-1).arguments, ['Địa lý', 3, difficulty, true]);
  }
  const created = await post('', { count: 3, documentId: 1 });
  const read = (path, user = 1, method = 'GET') => fetch(url + path, { method, headers: { user } });
  assert.equal((await read('/7', 2)).status, 404);
  assert.equal((await read('/7', 2, 'DELETE')).status, 404);
  assert.equal((await (await read('/7')).json()).questions[0].correct, undefined);
  assert.equal(created.status, 201);
  assert.deepEqual(Object.keys((await created.json()).questions[0]), ['question','options']);
  const submit = user => post('/7/submit', { answers: [0,1,3] }, user);
  assert.equal((await submit(2)).status, 404);
  assert.equal((await (await submit()).json()).score, 2);
  assert.equal((await submit()).status, 409);
  assert.equal((await (await read('/7')).json()).questions[0].correct, 0);
  assert.equal((await (await read('/stats')).json()).correct, 2);
  assert.equal((await read('/7', 1, 'DELETE')).status, 200);
  assert.deepEqual(await (await fetch(url, { headers: { user: 1 } })).json(), [{ score: 2 }]);
});
