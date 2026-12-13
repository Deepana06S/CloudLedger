import { z } from 'zod';

const scopeSchema = z
  .object({
    dimension: z.enum(['all', 'provider', 'service', 'team', 'project', 'environment']),
    value: z.string().trim().max(120).optional()
  })
  .strict()
  .refine(
    (scope) => {
      if (scope.dimension === 'all') return true;
      return Boolean(scope.value && scope.value.trim().length > 0);
    },
    { message: 'Scope value is required when dimension is not "all"' }
  )
  .transform((scope) => ({
    dimension: scope.dimension,
    value: scope.dimension === 'all' ? undefined : scope.value.trim()
  }));

const thresholdsSchema = z
  .array(z.number().int().min(1).max(500))
  .min(1)
  .max(10)
  .transform((arr) => [...new Set(arr)].sort((a, b) => a - b));

export const createBudgetSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    scope: scopeSchema,
    period: z.enum(['monthly']).default('monthly'),
    limitMinor: z.number().int().positive('Budget limit must be greater than zero'),
    thresholds: thresholdsSchema.default([50, 80, 100]),
    enabled: z.boolean().default(true)
  })
  .strict();

export const updateBudgetSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    scope: scopeSchema.optional(),
    limitMinor: z.number().int().positive('Budget limit must be greater than zero').optional(),
    thresholds: thresholdsSchema.optional(),
    enabled: z.boolean().optional()
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update'
  });
