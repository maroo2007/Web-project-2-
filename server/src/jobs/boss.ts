import PgBoss from 'pg-boss';
import { env } from '../config/env';
import type { JobQueue } from '../deps';
import { TZ } from '../lib/dates';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { emitJobUpdate } from '../realtime';
import { runDailyReports, runReport } from '../modules/reports/reports.service';

// Background jobs with pg-boss (queue tables live in the `pgboss` schema of the
// same PostgreSQL database). Master doc 12.2.
export const QUEUES = { daily: 'daily-report', generate: 'report-generate' } as const;
export const QUEUE_NAMES = [QUEUES.daily, QUEUES.generate];

const RETRY = { retryLimit: 3, retryDelay: 30, retryBackoff: true };

export interface BossQueue extends JobQueue {
  stop(): Promise<void>;
}

/**
 * pg-boss talks to Postgres through node-postgres, which reads the URL a little differently
 * from Prisma: it treats sslmode=require as "verify the certificate chain", while Prisma and
 * libpq treat it as "always encrypt". Managed poolers (Supabase, Neon) present chains that
 * node-postgres can't verify without their CA file, so give both connections the libpq
 * meaning, and drop Prisma's own `schema` parameter.
 */
export function pgConnection(url: string) {
  const u = new URL(url);
  const sslmode = u.searchParams.get('sslmode');
  u.searchParams.delete('sslmode');
  u.searchParams.delete('schema');
  return {
    connectionString: u.toString(),
    ...(sslmode && sslmode !== 'disable' ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}

export async function startJobQueue(): Promise<BossQueue> {
  const boss = new PgBoss({ ...pgConnection(env.DATABASE_URL), schema: 'pgboss' });
  let healthy = false;
  boss.on('error', (err) => logger.error({ err }, 'pg-boss error'));

  await boss.start();
  for (const name of QUEUE_NAMES) {
    if (!(await boss.getQueue(name))) await boss.createQueue(name, { name, ...RETRY });
  }

  await boss.work<{ reportId: string }>(QUEUES.generate, async (jobs) => {
    for (const job of jobs) {
      emitJobUpdate({ id: job.id, queue: QUEUES.generate, state: 'active' });
      try {
        await runReport(job.data.reportId);
        emitJobUpdate({ id: job.id, queue: QUEUES.generate, state: 'completed' });
      } catch (err) {
        emitJobUpdate({ id: job.id, queue: QUEUES.generate, state: 'failed' });
        throw err;
      }
    }
  });

  await boss.work(QUEUES.daily, async (jobs) => {
    for (const job of jobs) {
      emitJobUpdate({ id: job.id, queue: QUEUES.daily, state: 'active' });
      try {
        const r = await runDailyReports();
        logger.info(r, 'Daily reports generated');
        emitJobUpdate({ id: job.id, queue: QUEUES.daily, state: 'completed' });
      } catch (err) {
        emitJobUpdate({ id: job.id, queue: QUEUES.daily, state: 'failed' });
        throw err;
      }
    }
  });

  // "They receive a report every morning": 07:00 Cairo time.
  await boss.schedule(QUEUES.daily, '0 7 * * *', {}, { tz: TZ });
  healthy = true;
  logger.info('Background jobs started (daily-report at 07:00 Africa/Cairo, report-generate on demand)');

  return {
    async enqueueReport(reportId: string) {
      const id = await boss.send(QUEUES.generate, { reportId }, RETRY);
      if (id) emitJobUpdate({ id, queue: QUEUES.generate, state: 'created' });
      return id;
    },
    isHealthy: () => healthy,
    async retry(jobId: string) {
      const rows = await prisma.$queryRaw<{ name: string; state: string }[]>`
        SELECT name, state::text AS state FROM pgboss.job WHERE id = ${jobId}::uuid LIMIT 1`;
      if (!rows.length) return null;
      await boss.retry(rows[0].name, jobId);
      emitJobUpdate({ id: jobId, queue: rows[0].name, state: 'retry' });
      return { id: jobId, queue: rows[0].name, state: 'retry' };
    },
    async stop() {
      healthy = false;
      await boss.stop({ graceful: true, timeout: 5000 });
    },
  };
}

/** Used when JOBS_ENABLED=false: reports are generated in-process right away. */
export function inlineJobQueue(): JobQueue {
  return {
    async enqueueReport(reportId: string) {
      setImmediate(() => {
        runReport(reportId).catch((err) => logger.error({ err, reportId }, 'Inline report failed'));
      });
      return null;
    },
    isHealthy: () => true,
  };
}
