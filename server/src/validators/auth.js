import { z } from 'zod';

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    workspaceName: z.string().trim().min(2, 'Workspace name is required').max(100),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, 'Currency must be a 3-letter ISO 4217 code')
      .default('USD')
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    password: z.string().min(1, 'Password is required').max(128)
  })
  .strict();

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    currentPassword: z.string().min(1).max(128).optional(),
    newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128).optional()
  })
  .strict()
  .refine(
    (data) => {
      if (data.newPassword && !data.currentPassword) return false;
      return Boolean(data.name || data.newPassword);
    },
    { message: 'Provide name or both currentPassword and newPassword' }
  );
