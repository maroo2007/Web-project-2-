import { db } from '../db.js';
import { broadcast } from './realtime.js';
import { notifyMuseumStaff } from './notifications.js';

// Background job queue stored in Postgres.
//  - Producers insert a row (enqueue) and return immediately (HTTP 202).
//  - The worker (processJobs) claims pending rows with FOR UPDATE SKIP LOCKED,
//    so two workers never run the same job, retries failures up to 3 times,
//    and records the outcome.
//  - The worker runs after the response via waitUntil, and on a schedule from
//    Vercel Cron (GET /api/v1/jobs/cron), which also enqueues the daily reports.

const MAX_ATTEMPTS = 3;

export async function enqueue(type, payload = {}, { createdBy = null } = {}) {
  return db.one('INSERT INTO jobs (type, payload, created_by) VALUES ($1, $2::jsonb, $3) RETURNING id, type, status, created_at', [
    type,
    JSON.stringify(payload),
    createdBy,
  ]);
}

async function claimNext() {
  return db.tx(async (tx) => {
    const { rows } = await tx.query(
      `SELECT id, type, payload, attempts FROM jobs
       WHERE status = 'pending' AND run_after <= now()
       ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED`,
    );
    if (!rows[0]) return null;
    await tx.query(`UPDATE jobs SET status = 'running', attempts = attempts + 1, started_at = now() WHERE id = $1`, [
      rows[0].id,
    ]);
    return rows[0];
  });
}

const handlers = {
  async daily_reports() {
    const museums = await db.many('SELECT id FROM museums WHERE is_active');
    const today = new Date();
    const end = new Date(today.getTime() - 24 * 3600 * 1000).toISOString().slice(0, 10);
    for (const m of museums) await enqueue('museum_report', { museumId: m.id, from: end, to: end, scheduled: true });
    return { enqueued: museums.length };
  },
  async museum_report(payload, job) {
    return generateMuseumReport({ ...payload, jobId: job.id });
  },
};

export async function processJobs({ limit = 20 } = {}) {
  const results = [];
  for (let i = 0; i < limit; i++) {
    const job = await claimNext();
    if (!job) break;
    try {
      const payload = typeof job.payload === 'string' ? JSON.parse(job.payload) : job.payload;
      const output = await handlers[job.type](payload, job);
      await db.query(`UPDATE jobs SET status = 'done', finished_at = now(), last_error = NULL WHERE id = $1`, [job.id]);
      results.push({ id: job.id, status: 'done', output });
    } catch (err) {
      const failed = job.attempts + 1 >= MAX_ATTEMPTS;
      await db.query(
        `UPDATE jobs SET status = $2, last_error = $3,
           run_after = now() + make_interval(secs => 30 * $4), finished_at = CASE WHEN $2 = 'failed' THEN now() END
         WHERE id = $1`,
        [job.id, failed ? 'failed' : 'pending', String(err.message).slice(0, 500), job.attempts + 1],
      );
      results.push({ id: job.id, status: failed ? 'failed' : 'retry', error: err.message });
    }
  }
  return results;
}

// Aggregates one museum's activity for a date range into a stored report.
export async function generateMuseumReport({ museumId, from, to, jobId = null }) {
  const range = [museumId, from, to];
  const totals = await db.one(
    `SELECT
       (SELECT COUNT(*)::int FROM scan_events WHERE museum_id = $1 AND created_at::date BETWEEN $2::date AND $3::date) AS scans,
       (SELECT COUNT(DISTINCT user_id)::int FROM scan_events WHERE museum_id = $1 AND created_at::date BETWEEN $2::date AND $3::date) AS visitors,
       (SELECT COUNT(*)::int FROM progress p JOIN challenges c ON c.id = p.challenge_id JOIN quests q ON q.id = c.quest_id
          WHERE q.museum_id = $1 AND p.completed_at::date BETWEEN $2::date AND $3::date) AS solved,
       (SELECT COALESCE(SUM(p.hints_used), 0)::int FROM progress p JOIN challenges c ON c.id = p.challenge_id JOIN quests q ON q.id = c.quest_id
          WHERE q.museum_id = $1 AND p.started_at::date BETWEEN $2::date AND $3::date) AS hints`,
    range,
  );
  const topArtifacts = await db.many(
    `SELECT a.code, a.name, COUNT(*)::int AS scans FROM scan_events s JOIN artifacts a ON a.id = s.artifact_id
     WHERE s.museum_id = $1 AND s.created_at::date BETWEEN $2::date AND $3::date
     GROUP BY a.id ORDER BY scans DESC, a.code LIMIT 5`,
    range,
  );
  const hardest = await db.many(
    `SELECT c.title, SUM(p.attempts)::int AS attempts, COUNT(p.completed_at)::int AS solved
     FROM progress p JOIN challenges c ON c.id = p.challenge_id JOIN quests q ON q.id = c.quest_id
     WHERE q.museum_id = $1 AND p.started_at::date BETWEEN $2::date AND $3::date
     GROUP BY c.id ORDER BY (SUM(p.attempts)::float / GREATEST(COUNT(p.completed_at), 1)) DESC LIMIT 3`,
    range,
  );
  const data = { totals, topArtifacts, hardest };
  const report = await db.one(
    `INSERT INTO reports (museum_id, job_id, period_start, period_end, data)
     VALUES ($1, $2, $3, $4, $5::jsonb) RETURNING id, museum_id, period_start, period_end, generated_at`,
    [museumId, jobId, from, to, JSON.stringify(data)],
  );
  await notifyMuseumStaff(museumId, {
    type: 'report_ready',
    title: 'Your engagement report is ready',
    body: `${totals.scans} scans and ${totals.solved} solved challenges between ${from} and ${to}.`,
    link: '/dashboard/reports',
  });
  await broadcast(`museum:${museumId}`, 'report_ready', { museumId, reportId: report.id });
  return { reportId: report.id };
}
