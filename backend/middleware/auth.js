const jwt = require('jsonwebtoken');
const db = require('../db');
const { findUserById, findDemoUser } = require('../models/loginModel');
const { DEMO_AUTH_ENABLED, DEMO_USERS } = require('../config/constants');

// /api/auth/me luôn yêu cầu JWT, kể cả khi API tài liệu đang ở chế độ demo.
async function authenticateJwt(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Bạn cần đăng nhập để tiếp tục.' });
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret?.trim()) {
    return next(new Error('Máy chủ chưa cấu hình JWT_SECRET.'));
  }

  let decoded;
  try {
    decoded = jwt.verify(authHeader.slice(7).trim(), jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
  }

  const userId = Number(decoded.userId || decoded.id || decoded.sub);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(401).json({ error: 'Token không chứa thông tin người dùng hợp lệ.' });
  }

  // Express 5 chuyển lỗi truy vấn đến middleware xử lý lỗi của ứng dụng.
  // JWT cũ chưa có tokenVersion chỉ được chấp nhận trước lần đăng xuất đầu tiên.
  const version = decoded.tokenVersion ?? 0;
  if (!Number.isSafeInteger(version) || version < 0) {
    return res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ.' });
  }
  const user = await findUserById(userId, version);
  if (!user) {
    return res.status(401).json({ error: 'Phiên đăng nhập đã kết thúc.' });
  }

  req.tokenVersion = version;
  req.user = user;
  req.authMode = 'jwt';
  return next();
}

async function authenticate(req, res, next) {
  if (req.headers.authorization) {
    return authenticateJwt(req, res, next);
  }
  if (!DEMO_AUTH_ENABLED) {
    return res.status(401).json({ error: 'Bạn cần đăng nhập để truy cập tài liệu.' });
  }

  const rawUserId = req.headers['x-user-id'];
  const demoUserId = rawUserId ? Number(rawUserId) : DEMO_USERS[0].id;
  if (!Number.isInteger(demoUserId) || demoUserId <= 0) {
    return res.status(401).json({ error: 'Mã người dùng demo (x-user-id) không hợp lệ.' });
  }

  const demo = DEMO_USERS.find((u) => u.id === demoUserId);
  if (!demo) {
    return res.status(401).json({ error: 'Tài khoản demo không được hỗ trợ.' });
  }

  const user = await findDemoUser(demo);
  if (!user) {
    return res.status(403).json({ error: 'Tài khoản demo không khả dụng.' });
  }
  req.user = user;
  req.authMode = 'demo';
  return next();
}

/**
 * Kiểm tra quyền sở hữu tài liệu của người dùng hiện tại.
 * - Không tồn tại tài liệu => 404
 * - Tài liệu thuộc người dùng khác => 403 Forbidden
 */
async function loadOwnedDocument(documentId, userId, options = { includeText: true }) {
  const numericId = Number(documentId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    const err = new Error('Mã tài liệu không hợp lệ.');
    err.statusCode = 400;
    throw err;
  }

  const columns = options.includeText
    ? 'id, user_id, title, original_name, stored_name, file_path, file_type, mime_type, file_size, extracted_text, char_count, word_count, page_count, summary_text, summary_level, summary_updated_at, created_at, updated_at'
    : 'id, user_id, title, original_name, stored_name, file_path, file_type, mime_type, file_size, char_count, word_count, page_count, summary_level, summary_updated_at, created_at, updated_at';

  const [rows] = await db.query(`SELECT ${columns} FROM documents WHERE id = ? LIMIT 1`, [
    numericId,
  ]);

  if (rows.length === 0) {
    const err = new Error('Không tìm thấy tài liệu.');
    err.statusCode = 404;
    throw err;
  }

  const doc = rows[0];
  if (doc.user_id !== userId) {
    const err = new Error('Bạn không có quyền truy cập tài liệu của người dùng khác.');
    err.statusCode = 403;
    throw err;
  }

  return doc;
}

module.exports = {
  authenticate,
  authenticateJwt,
  loadOwnedDocument,
};
