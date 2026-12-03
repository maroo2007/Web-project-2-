// Jest global setup: a real PostgreSQL with migrations applied.
// - CI (GitHub Actions) provides DATABASE_URL from a Postgres service container.
// - Locally, set DATABASE_URL_TEST to reuse a database, or leave both unset and a
//   throwaway embedded Postgres is started in a temp directory on port 5434.
import { execSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startEmbeddedPostgres } from '../scripts/embedded-pg.mjs';

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export default async function globalSetup() {
  let url = process.env.DATABASE_URL_TEST || process.env.DATABASE_URL;
  if (!url) {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'musequest-test-pg-'));
    const port = Number(process.env.TEST_PG_PORT || 5434);
    const started = await startEmbeddedPostgres({ dir, port, database: 'musequest_test', persistent: false });
    globalThis.__MQ_PG__ = started.pg;
    url = started.url;
  }
  process.env.DATABASE_URL = url;
  execSync('npx prisma migrate deploy', {
    cwd: serverDir,
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
}
