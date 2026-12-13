import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function originCheck(req, _res, next) {
  if (!MUTATING_METHODS.has(req.method)) {
    return next();
  }

  const origin = req.get('origin');
  if (!origin) {
    return next();
  }

  if (!env.ALLOWED_ORIGINS.includes(origin)) {
    return next(
      new AppError(403, 'FORBIDDEN_ORIGIN', 'Request origin is not allowed', { origin })
    );
  }

  return next();
}
