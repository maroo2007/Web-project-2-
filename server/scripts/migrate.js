import { migrate } from '../src/migrate.js';
import { getDb } from '../src/db.js';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Copy server/.env.example to server/.env first.');
  process.exit(1);
}

const ran = await migrate({ log: (m) => console.log(m) });
console.log(ran.length ? `Done: ${ran.length} migration(s) applied.` : 'Database is up to date.');
await (await getDb()).end();
