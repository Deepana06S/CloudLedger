import { z } from 'zod';

const tagKeyRegex = /^[a-z0-9_-]{1,40}$/;

export const updateWorkspaceSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    requiredTagKeys: z
      .array(z.string().trim().toLowerCase().regex(tagKeyRegex, 'Invalid tag key format'))
      .max(20)
      .optional()
  })
  .strict()
  .refine((data) => data.name !== undefined || data.requiredTagKeys !== undefined, {
    message: 'Provide at least one field to update'
  });

export const createMemberSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    role: z.enum(['admin', 'analyst', 'viewer'])
  })
  .strict();

export const updateMemberRoleSchema = z
  .object({
    role: z.enum(['admin', 'analyst', 'viewer'])
  })
  .strict();
