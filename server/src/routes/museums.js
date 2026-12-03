import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { asyncHandler, badRequest, notFound } from '../lib/errors.js';
import { pageClause, pageResult, paginationSchema, WhereBuilder } from '../lib/pagination.js';
import { authorize, ROLES } from '../middleware/auth.js';
import { idParam, validate } from '../middleware/validate.js';
import { patchOf } from '../lib/schema.js';

export const router = Router();

const museumBody = {
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{3,40}$/, 'Use 3-40 lowercase letters, numbers or dashes.'),
  name: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(80),
  country: z.string().trim().min(2).max(80),
  description: z.string().trim().max(1000).default(''),
  isActive: z.boolean().default(true),
};

const toMuseum = (m) => ({
  id: m.id,
  slug: m.slug,
  name: m.name,
  city: m.city,
  country: m.country,
  description: m.description,
  isActive: m.is_active,
  questCount: m.quest_count ?? undefined,
  artifactCount: m.artifact_count ?? undefined,
});

// Public catalogue: paginated, filterable by text, country and city.
router.get(
  '/',
  validate({
    query: {
      ...paginationSchema,
      q: z.string().trim().max(80).optional(),
      country: z.string().trim().max(80).optional(),
      city: z.string().trim().max(80).optional(),
      includeInactive: z.enum(['true', 'false']).optional(),
    },
  }),
  asyncHandler(async (req, res) => {
    const query = req.valid.query;
    const where = new WhereBuilder();
    where.add('(m.name ILIKE ? OR m.city ILIKE ?)', query.q && `%${query.q}%`);
    where.add('m.country ILIKE ?', query.country);
    where.add('m.city ILIKE ?', query.city);
    if (!(query.includeInactive === 'true' && req.user?.role === ROLES.SUPER_ADMIN)) where.raw('m.is_active');
    const { limit, offset } = pageClause(query);
    const total = (await db.one(`SELECT COUNT(*)::int AS n FROM museums m ${where.sql}`, where.params)).n;
    const rows = await db.many(
      `SELECT m.*,
         (SELECT COUNT(*)::int FROM quests q WHERE q.museum_id = m.id AND q.is_published) AS quest_count,
         (SELECT COUNT(*)::int FROM artifacts a WHERE a.museum_id = m.id) AS artifact_count
       FROM museums m ${where.sql} ORDER BY m.name LIMIT ${limit} OFFSET ${offset}`,
      where.params,
    );
    res.json(pageResult(rows.map(toMuseum), total, query));
  }),
);

router.get(
  '/:slug',
  validate({ params: { slug: z.string().regex(/^[a-z0-9-]{3,40}$/) } }),
  asyncHandler(async (req, res) => {
    const m = await db.one('SELECT * FROM museums WHERE slug = $1 AND is_active', [req.valid.params.slug]);
    if (!m) throw notFound('Museum');
    const quests = await db.many(
      `SELECT q.id, q.title, q.summary, q.difficulty,
         (SELECT COUNT(*)::int FROM challenges c WHERE c.quest_id = q.id) AS steps
       FROM quests q WHERE q.museum_id = $1 AND q.is_published ORDER BY q.id`,
      [m.id],
    );
    res.json({ museum: toMuseum(m), quests });
  }),
);

router.post(
  '/',
  authorize(ROLES.SUPER_ADMIN),
  validate({ body: museumBody }),
  asyncHandler(async (req, res) => {
    const b = req.valid.body;
    const m = await db.one(
      `INSERT INTO museums (slug, name, city, country, description, is_active)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [b.slug, b.name, b.city, b.country, b.description, b.isActive],
    );
    res.status(201).json({ museum: toMuseum(m) });
  }),
);

router.patch(
  '/:id',
  authorize(ROLES.SUPER_ADMIN),
  validate({ params: idParam(), body: patchOf(museumBody) }),
  asyncHandler(async (req, res) => {
    const b = req.valid.body;
    const columns = { slug: b.slug, name: b.name, city: b.city, country: b.country, description: b.description, is_active: b.isActive };
    const sets = [];
    const params = [req.valid.params.id];
    for (const [col, value] of Object.entries(columns)) {
      if (value === undefined) continue;
      params.push(value);
      sets.push(`${col} = $${params.length}`);
    }
    if (!sets.length) throw badRequest('Nothing to update.');
    const m = await db.one(`UPDATE museums SET ${sets.join(', ')} WHERE id = $1 RETURNING *`, params);
    if (!m) throw notFound('Museum');
    res.json({ museum: toMuseum(m) });
  }),
);

router.delete(
  '/:id',
  authorize(ROLES.SUPER_ADMIN),
  validate({ params: idParam() }),
  asyncHandler(async (req, res) => {
    const { rowCount } = await db.query('DELETE FROM museums WHERE id = $1', [req.valid.params.id]);
    if (!rowCount) throw notFound('Museum');
    res.status(204).end();
  }),
);

// Staff assignment (many-to-many between curators and museums).
router.get(
  '/:id/staff',
  authorize(ROLES.SUPER_ADMIN),
  validate({ params: idParam() }),
  asyncHandler(async (req, res) => {
    const rows = await db.many(
      `SELECT u.id, u.display_name, u.email, ms.assigned_at FROM museum_staff ms JOIN users u ON u.id = ms.user_id
       WHERE ms.museum_id = $1 ORDER BY u.display_name`,
      [req.valid.params.id],
    );
    res.json({ data: rows.map((r) => ({ id: r.id, displayName: r.display_name, email: r.email, assignedAt: r.assigned_at })) });
  }),
);

router.post(
  '/:id/staff',
  authorize(ROLES.SUPER_ADMIN),
  validate({ params: idParam(), body: { userId: z.coerce.number().int().positive() } }),
  asyncHandler(async (req, res) => {
    const user = await db.one('SELECT role FROM users WHERE id = $1', [req.valid.body.userId]);
    if (!user) throw notFound('User');
    if (user.role !== ROLES.CURATOR) throw badRequest('Only curators can be assigned to a museum.');
    await db.query('INSERT INTO museum_staff (museum_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [
      req.valid.params.id,
      req.valid.body.userId,
    ]);
    res.status(201).json({ ok: true });
  }),
);

router.delete(
  '/:id/staff/:userId',
  authorize(ROLES.SUPER_ADMIN),
  validate({ params: { ...idParam(), ...idParam('userId') } }),
  asyncHandler(async (req, res) => {
    await db.query('DELETE FROM museum_staff WHERE museum_id = $1 AND user_id = $2', [
      req.valid.params.id,
      req.valid.params.userId,
    ]);
    res.status(204).end();
  }),
);
