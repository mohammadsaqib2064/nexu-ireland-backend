const jwt = require('jsonwebtoken');
const User = require('../src/models/User');

const login = async (req, res, next) => {
  try {
    // Normalize email so login works even if casing/spaces differ.
    const { email, password } = req.validatedData;
    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    const isPasswordValid = await user.comparePassword(password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Keep role in token so downstream middleware can gate demo/admin actions.
    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      success: true,
      message: 'Login successful',
      token,
      role: user.role,
      isDemo: user.role === 'demo',
    });
  } catch (error) {
    next(error);
  }
};

const me = (req, res) => {
  // If we hit this route, auth middleware already validated the token.
  return res.status(200).json({ success: true, user: req.user });
};

module.exports = { login, me };
