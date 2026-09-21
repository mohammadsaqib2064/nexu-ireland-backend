const express = require('express');
const router = express.Router();
const { login, me } = require('../controllers/authController');
const validateLogin = require('../validators/authValidator');
const { authLimiter } = require('../middleware/rateLimiter');
const { authenticate } = require('../middleware/auth');

router.post('/login', validateLogin, authLimiter, login);
router.get('/me', authenticate, me);

module.exports = router;
