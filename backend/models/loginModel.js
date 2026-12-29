const db = require('../db');

async function loginByEmail(email) {
    const [rows] = await db.query(
        `SELECT id, full_name, email, password_hash, role
         FROM users
         WHERE email = ?
         LIMIT 1`, [email]
    );
    return rows[0] || null;
}

// Chỉ lấy thông tin công khai khi xác thực một phiên đăng nhập.
async function findUserById(id) {
    const [rows] = await db.query(
        'SELECT id, full_name, email, role FROM users WHERE id = ? LIMIT 1',
        [id]
    );
    return rows[0] || null;
}

// ID 1 và 2 có thể đã thuộc về tài khoản thật trước khi bật chế độ demo.
async function findDemoUser({ id, email, role }) {
    const [rows] = await db.query(
        `SELECT id, full_name, email, role FROM users
         WHERE id = ? AND email = ? AND role = ? AND password_hash IS NULL
         LIMIT 1`,
        [id, email, role]
    );
    return rows[0] || null;
}

module.exports = {
    loginByEmail,
    findUserById,
    findDemoUser,
}
