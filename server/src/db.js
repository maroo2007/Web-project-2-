import { config } from './config.js';

// One small interface over two drivers:
//  - "pg": node-postgres pool against the managed Supabase database (dev + prod)
//  - "pglite": in-memory Postgres compiled to WASM, used by the automated tests
// Every query in the app goes through db.query(text, params) with $1 placeholders,
// so user input never reaches SQL as text.

let driver = null;

async function createPg() {
  const { default: pg } = await import('pg');
  // Return DATE columns as plain 'YYYY-MM-DD' strings instead of shifting them through local time.
  pg.types.setTypeParser(1082, (v) => v);
  const pool = new pg.Pool({
    connectionString: config.databaseUrl,
    max: config.isProd ? 3 : 10,
    idleTimeoutMillis: 10_000,
    ssl: config.databaseUrl.includes('localhost') ? false : { rejectUnauthorized: false },
  });
  return {
    query: (text, params) => pool.query(text, params),
    exec: (text) => pool.query(text),
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn({ query: (t, p) => client.query(t, p) });
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
    end: () => pool.end(),
  };
}

async function createPglite() {
  const { PGlite } = await import('@electric-sql/pglite');
  const pg = new PGlite();
  const wrap = (q) => async (text, params = []) => {
    const res = await q.query(text, params);
    return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
  };
  return {
    query: wrap(pg),
    exec: (text) => pg.exec(text),
    tx: (fn) => pg.transaction((tx) => fn({ query: wrap(tx) })),
    end: () => pg.close(),
  };
}

export async function getDb() {
  if (!driver) {
    driver = config.dbDriver === 'pglite' ? createPglite() : createPg();
  }
  return driver;
}

export const db = {
  async query(text, params) {
    return (await getDb()).query(text, params);
  },
  async one(text, params) {
    const { rows } = await (await getDb()).query(text, params);
    return rows[0] ?? null;
  },
  async many(text, params) {
    const { rows } = await (await getDb()).query(text, params);
    return rows;
  },
  async exec(text) {
    return (await getDb()).exec(text);
  },
  async tx(fn) {
    return (await getDb()).tx(fn);
  },
};

// Used by tests to start from an empty database.
export async function resetDbForTests() {
  if (driver) {
    await (await driver).end();
    driver = null;
  }
}
