import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  BCRYPT_ROUNDS: z.string().transform(Number).pipe(z.number().int().min(10).max(15)).default('12'),
  PORT: z.string().transform(Number).pipe(z.number().int().positive()).default('4000'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  FILE_STORAGE_URL: z.string().url().optional(),
  QR_HMAC_SECRET: z
    .string()
    .min(32, 'QR_HMAC_SECRET must be at least 32 characters')
    .optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  console.error(JSON.stringify(parsed.error.format(), null, 2));
  process.exit(1);
}

const base = parsed.data;

/** HMAC secret for signed QR payloads; defaults to JWT access secret when unset. */
export const env = {
  ...base,
  QR_HMAC_SECRET: base.QR_HMAC_SECRET ?? base.JWT_ACCESS_SECRET,
};
