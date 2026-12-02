const jwt = require('jsonwebtoken');

/**
 * Protects private routes by verifying the Bearer JWT.
 * Attaches { userId, shopId } to req.user for downstream controllers.
 */
const protect = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401);
    return next(new Error('Not authorized, missing token'));
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      userId: decoded.userId,
      shopId: decoded.shopId,
    };
    return next();
  } catch (error) {
    res.status(401);
    return next(new Error('Not authorized, invalid or expired token'));
  }
};

module.exports = { protect };
