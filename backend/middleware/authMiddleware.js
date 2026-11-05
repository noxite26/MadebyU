const jwt = require('jsonwebtoken');

const protect = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    console.warn('[Auth] No token provided on', req.originalUrl);
    return res.status(401).json({ message: 'Not authorized — no token provided' });
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    console.warn('[Auth] Malformed Authorization header on', req.originalUrl);
    return res.status(401).json({ message: 'Not authorized — malformed token' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: decoded.id, email: decoded.email, role: decoded.role };
    console.log(`[Auth] ✅ Verified user_id=${req.user.id} on ${req.method} ${req.originalUrl}`);
    return next();
  } catch (err) {
    console.error('[Auth] Token verification failed:', err.message);
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token expired — please log in again' });
    }
    return res.status(401).json({ message: 'Not authorized — invalid token' });
  }
};

module.exports = { protect };
