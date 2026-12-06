// Local PostgreSQL for development and tests without Docker or a system install.
// Uses the `embedded-postgres` package (real Postgres binaries per platform).
import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';

export const PG_USER = 'postgres';
export const PG_PASSWORD = 'postgres';

/**
 * Starts (initialising on first use) a cluster in `dir` on `port` and makes sure
 * `database` exists. Returns the EmbeddedPostgres instance and its URL.
 */
export async function startEmbeddedPostgres({ dir, port, database, persistent = true, quiet = true }) {
  const { default: EmbeddedPostgres } = await import('embedded-postgres');
  const pg = new EmbeddedPostgres({
    databaseDir: dir,
    port,
    user: PG_USER,
    password: PG_PASSWORD,
    persistent,
    // UTF8 regardless of the OS locale (Windows would otherwise pick WIN1252 and reject Arabic text).
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    onLog: quiet ? () => {} : (m) => process.stdout.write(String(m)),
    onError: (e) => {
      const msg = String(e instanceof Error ? e.message : e);
      if (!quiet || /FATAL|PANIC/.test(msg)) process.stderr.write(`[postgres] ${msg}\n`);
    },
  });

  if (!existsSync(path.join(dir, 'PG_VERSION'))) {
    await pg.initialise();
  } else {
    // A crash can leave a stale lock file behind that blocks the next start.
    const pid = path.join(dir, 'postmaster.pid');
    if (existsSync(pid)) {
      try {
        rmSync(pid);
      } catch {
        /* still running or locked: start() will report it */
      }
    }
  }
  await pg.start();
  try {
    await pg.createDatabase(database);
  } catch (err) {
    const msg = String(err instanceof Error ? err.message : err);
    if (!/already exists/i.test(msg)) throw err;
  }
  const url = `postgresql://${PG_USER}:${PG_PASSWORD}@127.0.0.1:${port}/${database}`;
  return { pg, url };
}
