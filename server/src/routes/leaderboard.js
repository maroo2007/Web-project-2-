import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { asyncHandler } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';

export const router = Router();

// Public leaderboard. Shows display names only, never emails.
router.get(
  '/',
  validate({
    query: {
      period: z.enum(['today', 'week', 'all']).default('week'),
      museumId: z.coerce.number().int().positive().optional(),
      limit: z.coerce.number().int().min(1).max(50).default(10),
    },
  }),
  asyncHandler(async (req, res) => {
    const { period, museumId, limit } = req.valid.query;
    const since = { today: "date_trunc('day', now())", week: "now() - interval '7 days'", all: "'-infinity'::timestamptz" }[period];
    const params = [limit];
    let museumFilter = '';
    if (museumId) {
      params.push(museumId);
      museumFilter = `AND q.museum_id = $${params.length}`;
    }
    const rows = await db.many(
      `SELECT u.id, u.display_name, SUM(p.points_awarded)::int AS points, COUNT(*)::int AS solved
       FROM progress p JOIN users u ON u.id = p.user_id JOIN challenges c ON c.id = p.challenge_id JOIN quests q ON q.id = c.quest_id
       WHERE p.completed_at >= ${since} AND u.role = 'visitor' AND u.is_active ${museumFilter}
       GROUP BY u.id ORDER BY points DESC, solved DESC, u.display_name LIMIT $1`,
      params,
    );
    res.json({ period, data: rows.map((r, i) => ({ rank: i + 1, id: r.id, displayName: r.display_name, points: r.points, solved: r.solved })) });
  }),
);
