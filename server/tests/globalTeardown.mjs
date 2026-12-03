export default async function globalTeardown() {
  const pg = globalThis.__MQ_PG__;
  if (pg) await pg.stop();
}
