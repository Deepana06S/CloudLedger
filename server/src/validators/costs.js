import { z } from 'zod';
import { paginationQuerySchema } from './common.js';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const baseCostFilters = {
  from: z.string().regex(isoDateRegex, 'from must be YYYY-MM-DD').optional(),
  to: z.string().regex(isoDateRegex, 'to must be YYYY-MM-DD').optional(),
  provider: z.enum(['aws', 'azure', 'gcp', 'other']).optional(),
  service: z.string().trim().min(1).max(100).optional(),
  team: z.string().trim().min(1).max(100).optional(),
  project: z.string().trim().min(1).max(100).optional(),
  environment: z.string().trim().min(1).max(60).optional()
};

export const listCostsQuerySchema = paginationQuerySchema
  .extend({
    ...baseCostFilters,
    importId: z.string().trim().min(1).optional(),
    search: z.string().trim().min(1).max(100).optional(),
    sortBy: z.enum(['usageDate', 'amountMinor', 'service', 'provider']).default('usageDate'),
    sortDir: z.enum(['asc', 'desc']).default('desc')
  })
  .strict();

export const analyticsQuerySchema = z
  .object({
    ...baseCostFilters,
    groupBy: z.enum(['provider', 'service', 'team', 'project', 'environment']).default('service')
  })
  .strict();

export const dashboardQuerySchema = z
  .object({
    from: z.string().regex(isoDateRegex, 'from must be YYYY-MM-DD').optional(),
    to: z.string().regex(isoDateRegex, 'to must be YYYY-MM-DD').optional(),
    provider: z.enum(['aws', 'azure', 'gcp', 'other']).optional(),
    team: z.string().trim().min(1).max(100).optional(),
    environment: z.string().trim().min(1).max(60).optional(),
    month: z.string().regex(/^\d{4}-\d{2}$/, 'month must be YYYY-MM').optional()
  })
  .strict();
