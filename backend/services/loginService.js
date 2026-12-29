
const argon2 = require('argon2');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const loginModel = require('../models/loginModel')

const dummyhash = argon2.hash(crypto.randomBytes(32));

async function login(email, password) {
    const user = await loginModel.loginByEmail(email);

    const hash = user?.password_hash || await dummyhash;
    const verifyPass = await argon2.verify (hash, password)

    if (!user?.password_hash || !verifyPass) {
        return null;
    }


    const token = jwt.sign(
        {
            userId: user.id,
            tokenVersion: user.token_version ?? 0
        },
        process.env.JWT_SECRET,
        {
            algorithm: 'HS256',
            expiresIn: process.env.JWT_EXPIRES_IN || '1h'
        }
    );

    return {
        token, user: {
            id: user.id,
            full_name: user.full_name,
            email: user.email,
            role: user.role,
        }
    }
}

module.exports = {
    login,
    logout: loginModel.endSessions,
}
