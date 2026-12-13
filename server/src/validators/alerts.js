import { z } from 'zod';
import { paginationQuerySchema } from './common.js';

export const listAlertsQuerySchema = paginationQuerySchema
  .extend({
    status: z.enum(['open', 'acknowledged', 'resolved']).optional(),
    type: z.enum(['budget_threshold', 'budget_forecast', 'anomaly']).optional(),
    severity: z.enum(['info', 'warning', 'critical']).optional()
  })
  .strict();
