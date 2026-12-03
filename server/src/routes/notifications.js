import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { asyncHandler, notFound } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { idParam, validate } from '../middleware/validate.js';

export const router = Router();
router.use(requireAuth);

router.get(
  '/',
  validate({ query: { unread: z.enum(['true', 'false']).optional() } }),
  asyncHandler(async (req, res) => {
    const onlyUnread = req.valid.query.unread === 'true';
    const rows = await db.many(
      `SELECT id, type, title, body, link, read_at, created_at FROM notifications
       WHERE user_id = $1 ${onlyUnread ? 'AND read_at IS NULL' : ''} ORDER BY created_at DESC LIMIT 30`,
      [req.user.id],
    );
    const unread = (await db.one('SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND read_at IS NULL', [req.user.id])).n;
    res.json({
      unread,
      data: rows.map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, link: n.link, readAt: n.read_at, createdAt: n.created_at })),
    });
  }),
);

router.post(
  '/:id/read',
  validate({ params: idParam() }),
  asyncHandler(async (req, res) => {
    const { rowCount } = await db.query('UPDATE notifications SET read_at = COALESCE(read_at, now()) WHERE id = $1 AND user_id = $2', [
      req.valid.params.id,
      req.user.id,
    ]);
    if (!rowCount) throw notFound('Notification');
    res.status(204).end();
  }),
);

router.post(
  '/read-all',
  asyncHandler(async (req, res) => {
    await db.query('UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL', [req.user.id]);
    res.status(204).end();
  }),
);
