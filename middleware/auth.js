const jwt = require('jsonwebtoken');

const authenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    const token = authHeader.substring(7);
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token',
    });
  }
};

const checkReadOnly = (req, res, next) => {
  if (req.method === 'GET') {
    return next();
  }

  // Demo role is read-only: GET is allowed, mutations are not.
  if (req.user && req.user.role === 'demo') {
    return res.status(403).json({
      success: false,
      message: 'Action not allowed in Demo Mode',
    });
  }

  next();
};

module.exports = { authenticate, checkReadOnly };
