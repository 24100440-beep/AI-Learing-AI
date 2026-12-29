const registerModel = require ("../models/registerModel")
const argon2 = require ("argon2")

async function register({ fullName, email, password }) {
    const passwordHash = await argon2.hash(password, {
        type: argon2.argon2id
    })
    return registerModel.register({
        fullName,
        email,
        passwordHash
    })
}

module.exports = {
    register
}
