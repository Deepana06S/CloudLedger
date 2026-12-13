import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, '../../.env');

dotenv.config({ path: envPath, quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().optional().default(''),
  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET must be configured in server/.env (at least 16 characters)'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => val === 'true'),
  DISABLE_RATE_LIMIT: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => val === 'true'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info')
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const data = parsed.data;

if (data.NODE_ENV === 'production') {
  if (!data.MONGODB_URI) {
    console.error('MONGODB_URI is required in production');
    process.exit(1);
  }
  if (data.JWT_SECRET.startsWith('replace-with-')) {
    console.error('JWT_SECRET must be replaced with a real secret in production');
    process.exit(1);
  }
}

export const env = {
  ...data,
  ALLOWED_ORIGINS: data.CLIENT_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  IS_COOKIE_SECURE: data.NODE_ENV === 'production' ? true : Boolean(data.COOKIE_SECURE)
};
