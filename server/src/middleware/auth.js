import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const TOKEN_COOKIE_NAME = 'cl_token';

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[TOKEN_COOKIE_NAME];
  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid or expired authentication session');
  }

  if (!payload?.sub) {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid authentication token payload');
  }

  const user = await User.findById(payload.sub).select('-passwordHash').lean();
  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'User account no longer exists');
  }

  const workspace = await Workspace.findById(user.workspaceId).lean();
  if (!workspace) {
    throw new AppError(401, 'UNAUTHORIZED', 'Workspace no longer exists');
  }

  req.user = {
    id: user._id.toString(),
    email: user.email,
    name: user.name,
    role: user.role,
    workspaceId: user.workspaceId.toString(),
    createdAt: user.createdAt
  };

  req.workspace = {
    id: workspace._id.toString(),
    name: workspace.name,
    currency: workspace.currency,
    requiredTagKeys: workspace.requiredTagKeys,
    createdAt: workspace.createdAt
  };

  next();
});
