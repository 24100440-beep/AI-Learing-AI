const loginService = require('../services/loginService');

async function login(req, res) {
    try {
        const { email, password } = req.body || {}
        if (typeof email !== 'string' ||
            typeof password !== 'string' ||
            !email.trim() ||
            !password ||
            email.length > 191 ||
            password.length > 1024
        ) {
            return res.status(400).json({
                message: "Email hoặc mật khẩu không hợp lệ"
            });
        }

        const result = await loginService.login(
            email.trim().toLowerCase(),
            password
        );

        if (!result) {
            return res.status(401).json({
                message: "Email mật khẩu không chính xác"
            })
        }

        return res.status(200).json({
            message: "Đăng nhập thành công",
            token: result.token,
            user: result.user
        })
    } catch (error) {
        console.error("Lỗi đăng nhập: ", error.message);

        return res.status(500).json({
            message: "Lỗi hệ thống"
        })
    }
}

async function logout(req, res) {
    await loginService.logout(req.user.id, req.tokenVersion);
    res.status(204).end();
}

module.exports = {
    login,
    logout,
}
