import { env } from '../config/env.js';
import { TOKEN_COOKIE_NAME } from '../middleware/auth.js';
import { loginUser, registerUser, updateOwnProfile } from '../services/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function setSessionCookie(res, token) {
  res.cookie(TOKEN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.IS_COOKIE_SECURE,
    maxAge: ONE_DAY_MS,
    path: '/'
  });
}

export const register = asyncHandler(async (req, res) => {
  const result = await registerUser(req.body);
  setSessionCookie(res, result.token);
  res.status(201).json({
    user: result.user,
    workspace: result.workspace
  });
});

export const login = asyncHandler(async (req, res) => {
  const result = await loginUser(req.body);
  setSessionCookie(res, result.token);
  res.status(200).json({
    user: result.user,
    workspace: result.workspace
  });
});

export const logout = asyncHandler(async (_req, res) => {
  res.clearCookie(TOKEN_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.IS_COOKIE_SECURE,
    path: '/'
  });
  res.status(200).json({ message: 'Logged out successfully' });
});

export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    user: req.user,
    workspace: req.workspace
  });
});

export const patchMe = asyncHandler(async (req, res) => {
  const user = await updateOwnProfile(req.user.id, req.user.workspaceId, req.body);
  res.status(200).json({ user });
});
