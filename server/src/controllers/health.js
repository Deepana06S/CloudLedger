import { getDbStatus } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getHealth = asyncHandler(async (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'cloudledger-api',
    database: getDbStatus(),
    timestamp: new Date().toISOString()
  });
});
