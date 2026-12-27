const jwt = require('jsonwebtoken');
const db = require('../db');
const { DEMO_AUTH_ENABLED, DEMO_USERS } = require('../config/constants');

/**
 * Middleware xác thực người dùng cho Module Tài liệu.
 *
 * 1) Ưu tiên JWT chuẩn (`Authorization: Bearer <token>`) khi đã ghép Module Đăng nhập (Thành viên 1)
 *    và có biến môi trường `JWT_SECRET`.
 * 2) Khi chưa ghép Auth (môi trường phát triển / DEMO_AUTH !== 'false'), hỗ trợ header `x-user-id`
 *    khớp với tài khoản demo trong bảng `users` (mặc định user id = 1) để chạy độc lập và kiểm thử
 *    phân quyền truy cập (403 Forbidden giữa tài khoản A và tài khoản B).
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';

    // Nhánh 1: Xác thực bằng JWT (dành cho tích hợp thực tế với Thành viên 1)
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      const jwtSecret = process.env.JWT_SECRET;

      if (!jwtSecret) {
        return res.status(500).json({
          error: 'Máy chủ chưa cấu hình JWT_SECRET để xác thực token.',
        });
      }

      try {
        const decoded = jwt.verify(token, jwtSecret);
        const userId = Number(decoded.userId || decoded.id || decoded.sub);
        if (!Number.isInteger(userId) || userId <= 0) {
          return res.status(401).json({ error: 'Token không chứa thông tin người dùng hợp lệ.' });
        }

        const [rows] = await db.query(
          'SELECT id, full_name, email, role FROM users WHERE id = ? LIMIT 1',
          [userId]
        );
        if (rows.length === 0) {
          return res.status(401).json({ error: 'Tài khoản không tồn tại.' });
        }

        req.user = rows[0];
        req.authMode = 'jwt';
        return next();
      } catch (_err) {
        return res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
      }
    }

    // Nhánh 2: Chế độ demo khi chưa tích hợp đăng nhập
    if (DEMO_AUTH_ENABLED) {
      const rawUserId = req.headers['x-user-id'];
      const demoUserId = rawUserId ? Number(rawUserId) : DEMO_USERS[0].id;

      if (!Number.isInteger(demoUserId) || demoUserId <= 0) {
        return res.status(401).json({ error: 'Mã người dùng demo (x-user-id) không hợp lệ.' });
      }

      const allowedDemoIds = DEMO_USERS.map((u) => u.id);
      if (!allowedDemoIds.includes(demoUserId)) {
        return res.status(401).json({ error: 'Tài khoản demo không được hỗ trợ.' });
      }

      const [rows] = await db.query(
        'SELECT id, full_name, email, role FROM users WHERE id = ? LIMIT 1',
        [demoUserId]
      );

      if (rows.length > 0) {
        req.user = rows[0];
      } else {
        const fallback = DEMO_USERS.find((u) => u.id === demoUserId);
        req.user = {
          id: fallback.id,
          full_name: fallback.fullName,
          email: fallback.email,
          role: fallback.role,
        };
      }
      req.authMode = 'demo';
      return next();
    }

    return res.status(401).json({
      error: 'Bạn cần đăng nhập để truy cập tài liệu.',
    });
  } catch (err) {
    return next(err);
  }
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
  loadOwnedDocument,
};
