const registerService = require("../services/registerService")

async function register(req, res) {
    const { fullName, email, password } = req.body || {};

    if (
        typeof fullName !== 'string' ||
        typeof email !== 'string' ||
        typeof password !== 'string'
    ) {
        return res.status(400).json({
            message: "Vui lòng nhập đầy đủ thông tin."
        })
    }

    const name = fullName.trim();
    const address = email.trim().toLowerCase();


    if (!name || name.length > 120 ) {
        return res.status(400).json({
            message: "Họ tên phải từ 1 đến 120 kí tự"
        })
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (address.length > 191 || !emailRegex.test(address)) {
        return res.status(400).json({
            message: 'Email không hợp lệ.'
        });
    }

    if (password.length > 1024 || [...password].length < 15) {
        return res.status(400).json({
            message: 'Mật khẩu phải từ 15 đến 1024 ký tự.'
        });
    }

    const id = await registerService.register({
        fullName: name,
        email: address,
        password
    })

    if (id === null) {
        return res.status(409).json({
            message: "Email đã tồn tại."
        })
    }

    return res.status(201).json({
        message: "Đăng kí thành công.",
        id
    })
}

module.exports = {
    register,
}
