const express = require('express');
const router = express.Router();
const { login, me } = require('../controllers/authController');
const validateLogin = require('../validators/authValidator');
const { authLimiter } = require('../middleware/rateLimiter');
const { authenticate } = require('../middleware/auth');

// Rate-limit login attempts to slow down brute-force noise.
router.post('/login', validateLogin, authLimiter, login);
// Lightweight session check used by frontend boot guard.
router.get('/me', authenticate, me);

module.exports = router;
