const jwt = require('jsonwebtoken');

const authenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    // No token? Bail early so private handlers never run.
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    const token = authHeader.substring(7);
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Stash decoded claims for role checks in later middleware/controllers.
    req.user = decoded;
    next();
  } catch (error) {
    // Covers tampered, expired, or malformed JWTs.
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

  // Demo users can browse but should never mutate server data.
  if (req.user && req.user.role === 'demo') {
    return res.status(403).json({
      success: false,
      message: 'Action not allowed in Demo Mode',
    });
  }

  next();
};

module.exports = { authenticate, checkReadOnly };
