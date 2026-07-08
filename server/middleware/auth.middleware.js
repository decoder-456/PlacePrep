import jwt from 'jsonwebtoken';
import passport from 'passport';
import User from '../models/User.js';

// In-memory blacklist for revoked tokens (for logout)
// Note: In a multi-instance deployment, this won't sync across instances.
const blacklistedTokens = new Set();

/**
 * Authenticate using JWT Bearer token.
 * Attaches req.user on success.
 */
export const authenticate = (req, res, next) => {
  passport.authenticate('jwt', { session: false }, (err, user, info) => {
    if (err) return next(err);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: info?.message || 'Unauthorized — invalid or expired token',
      });
    }
    
    // Check if token is blacklisted
    const token = req.headers.authorization?.split(' ')[1];
    if (token && blacklistedTokens.has(token)) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized — token has been revoked',
      });
    }

    req.user = user;
    return next();
  })(req, res, next);
};

/**
 * Generate JWT access token.
 */
export const generateAccessToken = (userId) => {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
    algorithm: 'HS256',
  });
};

/**
 * Generate JWT refresh token.
 */
export const generateRefreshToken = (userId) => {
  return jwt.sign({ sub: userId }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    algorithm: 'HS256',
  });
};

/**
 * Verify refresh token and return userId.
 */
export const verifyRefreshToken = (token) => {
  try {
    const payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET, {
      algorithms: ['HS256'],
    });
    return payload.sub;
  } catch {
    return null;
  }
};

/**
 * Blacklist a token (for logout).
 * We add it to an in-memory Set. We could periodically clean up expired tokens here.
 */
export const blacklistToken = async (token) => {
  blacklistedTokens.add(token);
  // Clean up strategy: periodically clearing or letting it grow depends on volume.
  // For this simplified architecture, adding it to the set is sufficient.
};

/**
 * Check if a token is blacklisted.
 */
export const isTokenBlacklisted = async (token) => {
  return blacklistedTokens.has(token);
};

/**
 * Optional authentication — attaches user if token is present, else continues.
 */
export const optionalAuthenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return next();
  return authenticate(req, res, next);
};
