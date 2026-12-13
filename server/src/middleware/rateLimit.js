import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

function createRateLimitHandler(message) {
  return (_req, res) => {
    res.status(429).json({
      error: {
        code: 'RATE_LIMITED',
        message,
        details: {}
      }
    });
  };
}

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.DISABLE_RATE_LIMIT || env.NODE_ENV === 'test',
  handler: createRateLimitHandler('Too many authentication attempts. Please try again later.')
});

export const importRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || req.ip,
  skip: () => env.DISABLE_RATE_LIMIT || env.NODE_ENV === 'test',
  handler: createRateLimitHandler('Too many CSV imports in the past hour. Please try again later.')
});
