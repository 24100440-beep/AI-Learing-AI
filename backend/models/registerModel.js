const db = require ('../db');

async function register({ fullName, email, passwordHash }) {
    try {
        const [result] = await db.query(
            'INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)',
            [fullName, email, passwordHash]
        );
        return result.insertId;
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return null;
        }

        throw err;
    }
    
}

module.exports = {
    register
}
