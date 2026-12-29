const express = require ("express")
const router =  express.Router()


const {rateLimit} = require ("express-rate-limit")
const loginController  = require ("../controllers/loginController")
const registerController = require ("../controllers/registerController")
const { authenticateJwt } = require('../middleware/auth');

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    message: {
        message: 'Bạn đăng nhập quá nhiều lần.'
    }
});

const registerLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    message: {
        message: 'Bạn đã gửi quá nhiều yêu cầu đăng ký.'
    }
});

//Đăng kí
router.post("/register", registerLimiter, registerController.register)

// Đăng nhập
router.post('/login', loginLimiter, loginController.login);
router.post('/logout', authenticateJwt, loginController.logout);

// Lấy thông tin người dùng hiện tại
router.get('/me', authenticateJwt, (req, res) => {
    res.status(200).json({
        user: req.user
    });
});

module.exports = router;
