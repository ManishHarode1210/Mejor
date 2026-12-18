const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { db } = require('../config/db');

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    },
    config.jwtSecret,
    { expiresIn: '7d' }
  );
}

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

async function resolveUserFromHeader(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await db.users.findById(payload.sub);
    return user ? sanitizeUser(user) : null;
  } catch {
    return null;
  }
}

async function requireAuth(req, res, next) {
  const user = await resolveUserFromHeader(req);
  if (!user) {
    return res.status(401).json({
      error: 'Authentication required. Please sign in to access your private RTI data.',
      code: 'UNAUTHORIZED',
    });
  }
  req.user = user;
  return next();
}

async function optionalAuth(req, res, next) {
  req.user = await resolveUserFromHeader(req);
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      error: 'Authentication required.',
      code: 'UNAUTHORIZED',
    });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      error: 'Admin access required to manage verified departments and usage metrics.',
      code: 'FORBIDDEN',
    });
  }
  return next();
}

module.exports = {
  signToken,
  sanitizeUser,
  requireAuth,
  optionalAuth,
  requireAdmin,
};
