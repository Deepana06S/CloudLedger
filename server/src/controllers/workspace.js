import {
  addMember,
  getWorkspace,
  listMembers,
  removeMember,
  updateMemberRole,
  updateWorkspace
} from '../services/workspace.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getWorkspaceDetails = asyncHandler(async (req, res) => {
  const workspace = await getWorkspace(req.user.workspaceId);
  res.status(200).json({ workspace });
});

export const patchWorkspaceDetails = asyncHandler(async (req, res) => {
  const workspace = await updateWorkspace(req.user.workspaceId, req.body);
  res.status(200).json({ workspace });
});

export const getMembers = asyncHandler(async (req, res) => {
  const members = await listMembers(req.user.workspaceId);
  res.status(200).json({ members });
});

export const postMember = asyncHandler(async (req, res) => {
  const member = await addMember(req.user.workspaceId, req.body);
  res.status(201).json({ member });
});

export const patchMemberRole = asyncHandler(async (req, res) => {
  const member = await updateMemberRole(req.user.workspaceId, req.params.id, req.body);
  res.status(200).json({ member });
});

export const deleteMember = asyncHandler(async (req, res) => {
  await removeMember(req.user.workspaceId, req.user.id, req.params.id);
  res.status(200).json({ message: 'Member removed' });
});
