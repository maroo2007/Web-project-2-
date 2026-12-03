import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    // Each test file gets its own process and its own in-memory Postgres (PGlite).
    pool: 'forks',
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      NODE_ENV: 'test',
      DB_DRIVER: 'pglite',
      JWT_ACCESS_SECRET: 'test-access-secret',
      JWT_REFRESH_SECRET: 'test-refresh-secret',
      CRON_SECRET: 'test-cron-secret',
      CORS_ORIGINS: 'http://localhost:5173',
      RATE_LIMIT_AUTH_MAX: '1000',
      RATE_LIMIT_MAX: '10000',
    },
  },
});
