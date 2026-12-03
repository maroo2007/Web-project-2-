// npm run db:start  ->  local PostgreSQL on port 5433 with data in server/.pgdata.
// Keeps running until you press Ctrl+C. Matches DATABASE_URL in .env.example.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startEmbeddedPostgres } from './embedded-pg.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.resolve(here, '..', '.pgdata');
const port = Number(process.env.PG_PORT || 5433);
const database = process.env.PG_DATABASE || 'musequest';

const { pg, url } = await startEmbeddedPostgres({ dir, port, database, persistent: true, quiet: true });
console.log(`PostgreSQL is running: ${url}`);
console.log(`Data directory: ${dir}`);
console.log('First time? Run: npm run prisma:deploy --workspace server && npm run seed --workspace server');
console.log('Press Ctrl+C to stop.');

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  console.log('\nStopping PostgreSQL...');
  try {
    await pg.stop();
  } finally {
    process.exit(0);
  }
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
// Keep the process alive.
setInterval(() => {}, 1 << 30);
