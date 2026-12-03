import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { asyncHandler } from '../lib/errors.js';
import { pageClause, pageResult, paginationSchema, WhereBuilder } from '../lib/pagination.js';
import { authorize, museumAccess, ROLES } from '../middleware/auth.js';
import { idParam, validate } from '../middleware/validate.js';

// Analytics for the curator dashboard and the super admin overview.
export const router = Router();

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD.');
const defaultRange = () => {
  const to = new Date();
  const from = new Date(to.getTime() - 13 * 24 * 3600 * 1000);
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) };
};

router.get(
  '/museums/:museumId/stats',
  authorize(ROLES.CURATOR, ROLES.SUPER_ADMIN),
  validate({ params: idParam('museumId'), query: { from: isoDate.optional(), to: isoDate.optional(), questId: z.coerce.number().int().positive().optional() } }),
  museumAccess(),
  asyncHandler(async (req, res) => {
    const museumId = req.valid.params.museumId;
    const { from, to } = { ...defaultRange(), ...Object.fromEntries(Object.entries(req.valid.query).filter(([, v]) => v)) };
    const questId = req.valid.query.questId ?? null;
    const range = [museumId, from, to];

    const totals = await db.one(
      `SELECT
         (SELECT COUNT(*)::int FROM scan_events WHERE museum_id = $1 AND created_at::date BETWEEN $2::date AND $3::date) AS scans,
         (SELECT COUNT(DISTINCT user_id)::int FROM scan_events WHERE museum_id = $1 AND created_at::date BETWEEN $2::date AND $3::date) AS visitors,
         (SELECT COUNT(*)::int FROM progress p JOIN challenges c ON c.id = p.challenge_id JOIN quests q ON q.id = c.quest_id
            WHERE q.museum_id = $1 AND p.completed_at::date BETWEEN $2::date AND $3::date) AS solved,
         (SELECT COALESCE(ROUND(100.0 * SUM(CASE WHEN p.hints_used > 0 THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0)), 0)::int
            FROM progress p JOIN challenges c ON c.id = p.challenge_id JOIN quests q ON q.id = c.quest_id
            WHERE q.museum_id = $1 AND p.started_at::date BETWEEN $2::date AND $3::date) AS hint_rate`,
      range,
    );
    // Scans and solves per day, with empty days filled in so the chart has no gaps.
    const daily = await db.many(
      `SELECT d::date::text AS day,
         (SELECT COUNT(*)::int FROM scan_events s WHERE s.museum_id = $1 AND s.created_at::date = d::date) AS scans,
         (SELECT COUNT(*)::int FROM progress p JOIN challenges c ON c.id = p.challenge_id JOIN quests q ON q.id = c.quest_id
            WHERE q.museum_id = $1 AND p.completed_at::date = d::date) AS solved
       FROM generate_series($2::date, $3::date, interval '1 day') AS d ORDER BY d`,
      range,
    );
    const byArtifact = await db.many(
      `SELECT a.code, a.name, COUNT(s.id)::int AS scans FROM artifacts a
       LEFT JOIN scan_events s ON s.artifact_id = a.id AND s.created_at::date BETWEEN $2::date AND $3::date
       WHERE a.museum_id = $1 GROUP BY a.id ORDER BY scans DESC, a.code LIMIT 8`,
      range,
    );
    // Funnel: how many visitors opened vs solved each step of a quest.
    const funnel = await db.many(
      `SELECT c.position, c.title, q.title AS quest,
         COUNT(p.user_id)::int AS started, COUNT(p.completed_at)::int AS solved,
         COALESCE(ROUND(AVG(p.attempts) FILTER (WHERE p.completed_at IS NOT NULL), 1), 0)::float AS avg_attempts
       FROM challenges c JOIN quests q ON q.id = c.quest_id
       LEFT JOIN progress p ON p.challenge_id = c.id AND p.started_at::date BETWEEN $2::date AND $3::date
       WHERE q.museum_id = $1 AND ($4::int IS NULL OR q.id = $4)
       GROUP BY c.id, q.id ORDER BY q.id, c.position`,
      [...range, questId],
    );
    res.json({
      range: { from, to },
      totals: { scans: totals.scans, visitors: totals.visitors, solved: totals.solved, hintRate: totals.hint_rate },
      daily,
      byArtifact,
      funnel: funnel.map((f) => ({ position: f.position, title: f.title, quest: f.quest, started: f.started, solved: f.solved, avgAttempts: f.avg_attempts })),
    });
  }),
);

// Visitor activity table: server-side pagination plus several combinable filters.
router.get(
  '/museums/:museumId/activity',
  authorize(ROLES.CURATOR, ROLES.SUPER_ADMIN),
  validate({
    params: idParam('museumId'),
    query: {
      ...paginationSchema,
      q: z.string().trim().max(80).optional(),
      questId: z.coerce.number().int().positive().optional(),
      status: z.enum(['solved', 'in_progress']).optional(),
      via: z.enum(['qr', 'code']).optional(),
      from: isoDate.optional(),
      to: isoDate.optional(),
      sort: z.enum(['recent', 'attempts', 'points']).default('recent'),
    },
  }),
  museumAccess(),
  asyncHandler(async (req, res) => {
    const q = req.valid.query;
    const where = new WhereBuilder([req.valid.params.museumId]).raw('qu.museum_id = $1');
    where.add('u.display_name ILIKE ?', q.q && `%${q.q}%`);
    where.add('qu.id = ?', q.questId);
    if (q.status) where.raw(q.status === 'solved' ? 'p.completed_at IS NOT NULL' : 'p.completed_at IS NULL');
    where.add('p.scanned_via = ?', q.via);
    where.add('p.started_at::date >= ?::date', q.from);
    where.add('p.started_at::date <= ?::date', q.to);
    const order = { recent: 'COALESCE(p.completed_at, p.started_at) DESC', attempts: 'p.attempts DESC', points: 'p.points_awarded DESC' }[q.sort];
    const from = `FROM progress p JOIN users u ON u.id = p.user_id JOIN challenges c ON c.id = p.challenge_id JOIN quests qu ON qu.id = c.quest_id`;
    const { limit, offset } = pageClause(q);
    const total = (await db.one(`SELECT COUNT(*)::int AS n ${from} ${where.sql}`, where.params)).n;
    const rows = await db.many(
      `SELECT u.display_name, qu.title AS quest, c.title AS challenge, c.position, p.attempts, p.hints_used,
         p.scanned_via, p.points_awarded, p.started_at, p.completed_at
       ${from} ${where.sql} ORDER BY ${order}, u.id LIMIT ${limit} OFFSET ${offset}`,
      where.params,
    );
    res.json(
      pageResult(
        rows.map((r) => ({
          visitor: r.display_name,
          quest: r.quest,
          challenge: r.challenge,
          position: r.position,
          attempts: r.attempts,
          hintsUsed: r.hints_used,
          via: r.scanned_via,
          points: r.points_awarded,
          startedAt: r.started_at,
          completedAt: r.completed_at,
        })),
        total,
        q,
      ),
    );
  }),
);

// Platform-wide numbers for super admins.
router.get(
  '/platform',
  authorize(ROLES.SUPER_ADMIN),
  asyncHandler(async (_req, res) => {
    const totals = await db.one(
      `SELECT (SELECT COUNT(*)::int FROM museums WHERE is_active) AS museums,
              (SELECT COUNT(*)::int FROM users WHERE role = 'visitor') AS visitors,
              (SELECT COUNT(*)::int FROM users WHERE role = 'curator') AS curators,
              (SELECT COUNT(*)::int FROM scan_events WHERE created_at > now() - interval '30 days') AS scans_30d,
              (SELECT COUNT(*)::int FROM progress WHERE completed_at > now() - interval '30 days') AS solved_30d`,
    );
    const byMuseum = await db.many(
      `SELECT m.id, m.name, COUNT(s.id)::int AS scans FROM museums m
       LEFT JOIN scan_events s ON s.museum_id = m.id AND s.created_at > now() - interval '30 days'
       GROUP BY m.id ORDER BY scans DESC, m.name`,
    );
    const signups = await db.many(
      `SELECT d::date::text AS day, (SELECT COUNT(*)::int FROM users u WHERE u.created_at::date = d::date) AS signups
       FROM generate_series(now()::date - 29, now()::date, interval '1 day') d ORDER BY d`,
    );
    const jobs = await db.many(
      `SELECT id, type, status, attempts, last_error, created_at, finished_at FROM jobs ORDER BY id DESC LIMIT 10`,
    );
    res.json({
      totals: { museums: totals.museums, visitors: totals.visitors, curators: totals.curators, scans30d: totals.scans_30d, solved30d: totals.solved_30d },
      byMuseum,
      signups,
      jobs: jobs.map((j) => ({ id: j.id, type: j.type, status: j.status, attempts: j.attempts, lastError: j.last_error, createdAt: j.created_at, finishedAt: j.finished_at })),
    });
  }),
);
