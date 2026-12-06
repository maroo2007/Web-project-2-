import { createServer } from 'node:http';
import { createApp } from './app';
import { env } from './config/env';
import { inlineJobQueue, startJobQueue, type BossQueue } from './jobs/boss';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { closeRealtime, initRealtime } from './realtime';
import { createDefaultStorage } from './storage';

// One process: REST API + Socket.IO + pg-boss worker (master doc 12.2).
async function main() {
  await prisma.$connect();
  const boss: BossQueue | null = env.JOBS_ENABLED ? await startJobQueue() : null;
  const app = createApp({ storage: createDefaultStorage(), jobs: boss ?? inlineJobQueue() });
  const server = createServer(app);
  initRealtime(server);

  server.listen(env.PORT, () => {
    logger.info(`MuseQuest API listening on http://localhost:${env.PORT} (health: /api/health, docs: /api/docs)`);
  });

  let closing = false;
  const shutdown = async (signal: string) => {
    if (closing) return;
    closing = true;
    logger.info(`${signal} received, shutting down`);
    const force = setTimeout(() => process.exit(1), 10_000);
    force.unref();
    closeRealtime();
    server.close();
    await boss?.stop().catch(() => undefined);
    await prisma.$disconnect().catch(() => undefined);
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.fatal({ err }, 'Failed to start');
  process.exit(1);
});
