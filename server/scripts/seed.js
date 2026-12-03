import { getDb, db } from '../src/db.js';
import { migrate } from '../src/migrate.js';
import { resetData, seed } from '../src/seed.js';

// Usage: npm run seed            (only into an empty database)
//        npm run seed -- --reset (wipe all data first)
const reset = process.argv.includes('--reset');
await migrate();
const { n } = await db.one('SELECT COUNT(*)::int AS n FROM museums');
if (n > 0 && !reset) {
  console.error('The database already has data. Run "npm run seed -- --reset" to wipe it and reseed.');
  process.exit(1);
}
if (reset) await resetData();
await seed();
console.log('Seeded demo museums, quests, accounts and a month of visitor activity.');
await (await getDb()).end();
