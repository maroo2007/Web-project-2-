// All runtime configuration comes from environment variables. Nothing secret is
// committed: see .env.example for the full list.
const env = process.env;
const isProd = env.NODE_ENV === 'production';
const isTest = env.NODE_ENV === 'test' || env.VITEST === 'true';

function required(name, fallbackForDev) {
  const value = env[name];
  if (value) return value;
  if (!isProd && fallbackForDev !== undefined) return fallbackForDev;
  throw new Error(`Missing required environment variable ${name}`);
}

export const config = {
  isProd,
  isTest,
  databaseUrl: env.DATABASE_URL || '',
  dbDriver: env.DB_DRIVER || (isTest ? 'pglite' : 'pg'),
  jwtAccessSecret: required('JWT_ACCESS_SECRET', 'dev-access-secret-change-me'),
  jwtRefreshSecret: required('JWT_REFRESH_SECRET', 'dev-refresh-secret-change-me'),
  accessTokenTtlSec: 15 * 60,
  refreshTokenTtlSec: 7 * 24 * 60 * 60,
  corsOrigins: (env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  cronSecret: env.CRON_SECRET || (isProd ? '' : 'dev-cron-secret'),
  blobToken: env.BLOB_READ_WRITE_TOKEN || '',
  rateLimit: {
    windowSec: Number(env.RATE_LIMIT_WINDOW_SEC || 60),
    max: Number(env.RATE_LIMIT_MAX || 120),
    authMax: Number(env.RATE_LIMIT_AUTH_MAX || 10),
  },
  realtimeEnabled: env.REALTIME_ENABLED === 'true',
  port: Number(env.PORT || 4000),
};
