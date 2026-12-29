const db = require('../db');

async function loginByEmail(email) {
    const [rows] = await db.query(
        `SELECT id, full_name, email, password_hash, role, token_version
         FROM users
         WHERE email = ? AND is_active = 1
         LIMIT 1`, [email]
    );
    return rows[0] || null;
}

async function findUserById(id, version) {
    const [rows] = await db.query(
        'SELECT id, full_name, email, role FROM users WHERE id = ? AND is_active = 1 AND token_version = ? LIMIT 1',
        [id, version]
    );
    return rows[0] || null;
}

// Chỉ kết thúc phiên cùng phiên bản, kể cả khi hai tab đăng xuất đồng thời.
async function endSessions(id, version) {
    await db.query(
        'UPDATE users SET token_version = token_version + 1 WHERE id = ? AND token_version = ?',
        [id, version]
    );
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
    endSessions,
    findUserById,
    findDemoUser,
}
