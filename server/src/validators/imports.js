import { z } from 'zod';
import { paginationQuerySchema } from './common.js';

export const commitImportBodySchema = z
  .object({
    mapping: z.string().min(2, 'Column mapping JSON is required'),
    defaultProvider: z.enum(['aws', 'azure', 'gcp', 'other']).default('other'),
    dateFormat: z.enum(['auto', 'MM/DD/YYYY', 'DD/MM/YYYY']).default('auto')
  })
  .strict();

export const listImportsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['processing', 'completed', 'completed_with_errors', 'failed']).optional()
});
