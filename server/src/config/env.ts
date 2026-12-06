// Environment variables are validated with Zod at startup (master doc 13.5).
// The server refuses to start if anything required is missing or malformed.
import { z } from 'zod';
import pkg from '../../package.json';

if (process.env.NODE_ENV !== 'test') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('dotenv').config();
}

const bool = (def: boolean) =>
  z
    .enum(['true', 'false', '1', '0', ''])
    .optional()
    .transform((v) => (v === undefined || v === '' ? def : v === 'true' || v === '1'));

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    // proxies in front of the app: 1 on Render, 2 when Vercel forwards /api to Render
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required').url('DATABASE_URL must be a postgres URL'),
    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    REFRESH_TOKEN_PEPPER: z.string().optional().default(''),
    CORS_ORIGINS: z
      .string()
      .min(1, 'CORS_ORIGINS is required')
      .transform((v) =>
        v
          .split(',')
          .map((s) => s.trim().replace(/\/$/, ''))
          .filter(Boolean),
      ),
    CLOUDINARY_CLOUD_NAME: z.string().optional(),
    CLOUDINARY_API_KEY: z.string().optional(),
    CLOUDINARY_API_SECRET: z.string().optional(),
    API_PUBLIC_URL: z.string().url().optional(),
    APP_VERSION: z.string().optional(),
    SWAGGER_ENABLED: bool(false),
    JOBS_ENABLED: bool(true),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
  })
  .superRefine((v, ctx) => {
    const cloud = [v.CLOUDINARY_CLOUD_NAME, v.CLOUDINARY_API_KEY, v.CLOUDINARY_API_SECRET];
    if (v.NODE_ENV === 'production' && cloud.some((x) => !x)) {
      ctx.addIssue({
        code: 'custom',
        path: ['CLOUDINARY_CLOUD_NAME'],
        message: 'CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET are required in production',
      });
    }
    if (v.NODE_ENV === 'production' && /change-me|example|secret{2,}/i.test(v.JWT_ACCESS_SECRET)) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_ACCESS_SECRET'],
        message: 'JWT_ACCESS_SECRET still holds the placeholder from .env.example; generate a random one',
      });
    }
    if (v.CORS_ORIGINS.includes('*')) {
      ctx.addIssue({ code: 'custom', path: ['CORS_ORIGINS'], message: 'Wildcard origins are not allowed' });
    }
  });

export type Env = z.infer<typeof schema>;

function load(): Env {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`);
    // eslint-disable-next-line no-console
    console.error(`Invalid environment configuration:\n${lines.join('\n')}`);
    process.exit(1);
  }
  return parsed.data;
}

export const env = load();

export const isProd = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
export const appVersion = env.APP_VERSION || pkg.version;
export const cloudinaryConfigured = Boolean(
  env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
);
export const swaggerEnabled = !isProd || env.SWAGGER_ENABLED;
export const apiPublicUrl = (env.API_PUBLIC_URL || `http://localhost:${env.PORT}`).replace(/\/$/, '');
