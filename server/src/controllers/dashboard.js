import { getDashboardSummary } from '../services/dashboard.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const result = await getDashboardSummary(req.user.workspaceId, req.query);
  res.status(200).json(result);
});
