import {
  acknowledgeAlert,
  listAlerts,
  resolveAlert,
  runManualEvaluation
} from '../services/alert.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getAlerts = asyncHandler(async (req, res) => {
  const result = await listAlerts(req.user.workspaceId, req.query);
  res.status(200).json(result);
});

export const postAcknowledgeAlert = asyncHandler(async (req, res) => {
  const alert = await acknowledgeAlert(req.user.workspaceId, req.params.id, req.user.id);
  res.status(200).json({ alert });
});

export const postResolveAlert = asyncHandler(async (req, res) => {
  const alert = await resolveAlert(req.user.workspaceId, req.params.id, req.user.id);
  res.status(200).json({ alert });
});

export const postEvaluateAlerts = asyncHandler(async (req, res) => {
  const result = await runManualEvaluation(req.user.workspaceId);
  res.status(200).json(result);
});
