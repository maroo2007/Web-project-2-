import { Router } from 'express';
import { z } from 'zod';
import { waitUntil } from '@vercel/functions';
import { db } from '../db.js';
import { asyncHandler, badRequest, unauthorized } from '../lib/errors.js';
import { pageClause, pageResult, paginationSchema } from '../lib/pagination.js';
import { authorize, museumAccess, ROLES } from '../middleware/auth.js';
import { idParam, validate } from '../middleware/validate.js';
import { config } from '../config.js';
import { enqueue, processJobs } from '../services/jobs.js';

export const router = Router();
const staff = authorize(ROLES.CURATOR, ROLES.SUPER_ADMIN);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

router.get(
  '/museums/:museumId/reports',
  staff,
  validate({ params: idParam('museumId'), query: paginationSchema }),
  museumAccess(),
  asyncHandler(async (req, res) => {
    const q = req.valid.query;
    const { limit, offset } = pageClause(q);
    const id = req.valid.params.museumId;
    const total = (await db.one('SELECT COUNT(*)::int AS n FROM reports WHERE museum_id = $1', [id])).n;
    const rows = await db.many(
      `SELECT id, period_start, period_end, data, generated_at FROM reports WHERE museum_id = $1
       ORDER BY generated_at DESC LIMIT ${limit} OFFSET ${offset}`,
      [id],
    );
    const pending = await db.many(
      `SELECT id, status, created_at FROM jobs WHERE type = 'museum_report' AND status IN ('pending', 'running')
       AND (payload->>'museumId')::int = $1 ORDER BY id`,
      [id],
    );
    res.json({
      ...pageResult(
        rows.map((r) => ({ id: r.id, periodStart: r.period_start, periodEnd: r.period_end, data: r.data, generatedAt: r.generated_at })),
        total,
        q,
      ),
      pending: pending.map((j) => ({ id: j.id, status: j.status, createdAt: j.created_at })),
    });
  }),
);

// Requesting a report only enqueues a background job and answers 202 at once.
// The job runs after the response (waitUntil) and is picked up by the cron worker if that run is cut short.
router.post(
  '/museums/:museumId/reports',
  staff,
  validate({ params: idParam('museumId'), body: { from: isoDate, to: isoDate } }),
  museumAccess(),
  asyncHandler(async (req, res) => {
    const { from, to } = req.valid.body;
    if (to < from) throw badRequest('The end date must be on or after the start date.', { fields: { to: 'Pick a date on or after the start date.' } });
    const job = await enqueue('museum_report', { museumId: req.valid.params.museumId, from, to }, { createdBy: req.user.id });
    if (!config.isTest) waitUntil(processJobs({ limit: 5 }).catch((err) => console.error('job worker', err)));
    res.status(202).json({ job: { id: job.id, status: job.status } });
  }),
);

// Scheduled worker. Vercel Cron calls this daily with "Authorization: Bearer <CRON_SECRET>".
router.get(
  '/jobs/cron',
  asyncHandler(async (req, res) => {
    if (!config.cronSecret || req.get('authorization') !== `Bearer ${config.cronSecret}`) throw unauthorized('Invalid cron credentials.');
    await enqueue('daily_reports');
    const results = await processJobs({ limit: 50 });
    res.json({ processed: results.length, results });
  }),
);
