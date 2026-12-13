import { getCostAnalytics, listCostRecords } from '../services/costAnalytics.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getCosts = asyncHandler(async (req, res) => {
  const result = await listCostRecords(req.user.workspaceId, req.query);
  res.status(200).json(result);
});

export const getAnalytics = asyncHandler(async (req, res) => {
  const result = await getCostAnalytics(req.user.workspaceId, req.query);
  res.status(200).json(result);
});
