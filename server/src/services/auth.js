import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { AppError } from '../utils/AppError.js';

const BCRYPT_ROUNDS = 10;

function formatUser(userDoc) {
  return {
    id: userDoc._id.toString(),
    email: userDoc.email,
    name: userDoc.name,
    role: userDoc.role,
    workspaceId: userDoc.workspaceId.toString(),
    createdAt: userDoc.createdAt
  };
}

function formatWorkspace(workspaceDoc) {
  return {
    id: workspaceDoc._id.toString(),
    name: workspaceDoc.name,
    currency: workspaceDoc.currency,
    requiredTagKeys: workspaceDoc.requiredTagKeys,
    createdAt: workspaceDoc.createdAt
  };
}

export function signSessionToken(userId) {
  return jwt.sign({ sub: userId }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '1d'
  });
}

export async function registerUser({ name, email, password, workspaceName, currency }) {
  const existing = await User.exists({ email });
  if (existing) {
    throw new AppError(409, 'CONFLICT', 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const workspace = await Workspace.create({
    name: workspaceName,
    currency,
    requiredTagKeys: ['team']
  });

  let user;
  try {
    user = await User.create({
      name,
      email,
      passwordHash,
      workspaceId: workspace._id,
      role: 'admin'
    });
  } catch (err) {
    await Workspace.deleteOne({ _id: workspace._id });
    throw err;
  }

  const token = signSessionToken(user._id.toString());

  return {
    token,
    user: formatUser(user),
    workspace: formatWorkspace(workspace)
  };
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email });
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const workspace = await Workspace.findById(user.workspaceId);
  if (!workspace) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const token = signSessionToken(user._id.toString());

  return {
    token,
    user: formatUser(user),
    workspace: formatWorkspace(workspace)
  };
}

export async function updateOwnProfile(userId, workspaceId, { name, currentPassword, newPassword }) {
  const user = await User.findOne({ _id: userId, workspaceId });
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  if (name) {
    user.name = name;
  }

  if (newPassword) {
    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      throw new AppError(400, 'INVALID_PASSWORD', 'Current password is incorrect');
    }
    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  }

  await user.save();
  return formatUser(user);
}
