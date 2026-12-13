import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { AppError } from '../utils/AppError.js';

const BCRYPT_ROUNDS = 10;

function formatWorkspace(workspaceDoc) {
  return {
    id: workspaceDoc._id.toString(),
    name: workspaceDoc.name,
    currency: workspaceDoc.currency,
    requiredTagKeys: workspaceDoc.requiredTagKeys,
    createdAt: workspaceDoc.createdAt
  };
}

function formatMember(userDoc) {
  return {
    id: userDoc._id.toString(),
    name: userDoc.name,
    email: userDoc.email,
    role: userDoc.role,
    workspaceId: userDoc.workspaceId.toString(),
    createdAt: userDoc.createdAt
  };
}

function assertValidObjectId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(404, 'NOT_FOUND', 'Resource not found');
  }
}

export async function getWorkspace(workspaceId) {
  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) {
    throw new AppError(404, 'NOT_FOUND', 'Workspace not found');
  }
  return formatWorkspace(workspace);
}

export async function updateWorkspace(workspaceId, { name, requiredTagKeys }) {
  const update = {};
  if (name !== undefined) {
    update.name = name;
  }
  if (requiredTagKeys !== undefined) {
    update.requiredTagKeys = [...new Set(requiredTagKeys)];
  }

  const workspace = await Workspace.findByIdAndUpdate(
    workspaceId,
    { $set: update },
    { new: true, runValidators: true }
  );

  if (!workspace) {
    throw new AppError(404, 'NOT_FOUND', 'Workspace not found');
  }

  return formatWorkspace(workspace);
}

export async function listMembers(workspaceId) {
  const members = await User.find({ workspaceId })
    .select('-passwordHash')
    .sort({ createdAt: 1 })
    .lean();

  return members.map(formatMember);
}

export async function addMember(workspaceId, { name, email, password, role }) {
  const existing = await User.exists({ email });
  if (existing) {
    throw new AppError(409, 'CONFLICT', 'A user with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const member = await User.create({
    workspaceId,
    name,
    email,
    passwordHash,
    role
  });

  return formatMember(member);
}

export async function updateMemberRole(workspaceId, targetMemberId, { role }) {
  assertValidObjectId(targetMemberId);

  const member = await User.findOne({ _id: targetMemberId, workspaceId });
  if (!member) {
    throw new AppError(404, 'NOT_FOUND', 'Workspace member not found');
  }

  if (member.role === 'admin' && role !== 'admin') {
    const adminCount = await User.countDocuments({ workspaceId, role: 'admin' });
    if (adminCount <= 1) {
      throw new AppError(
        400,
        'LAST_ADMIN_REQUIRED',
        'Workspace must retain at least one admin member'
      );
    }
  }

  member.role = role;
  await member.save();
  return formatMember(member);
}

export async function removeMember(workspaceId, actorUserId, targetMemberId) {
  assertValidObjectId(targetMemberId);

  if (actorUserId === targetMemberId) {
    throw new AppError(400, 'SELF_DELETE_FORBIDDEN', 'You cannot remove your own account');
  }

  const member = await User.findOne({ _id: targetMemberId, workspaceId });
  if (!member) {
    throw new AppError(404, 'NOT_FOUND', 'Workspace member not found');
  }

  if (member.role === 'admin') {
    const adminCount = await User.countDocuments({ workspaceId, role: 'admin' });
    if (adminCount <= 1) {
      throw new AppError(
        400,
        'LAST_ADMIN_REQUIRED',
        'Workspace must retain at least one admin member'
      );
    }
  }

  await User.deleteOne({ _id: member._id, workspaceId });
}
