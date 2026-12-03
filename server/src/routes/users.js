import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '../db.js';
import { asyncHandler, badRequest, notFound } from '../lib/errors.js';
import { pageClause, pageResult, paginationSchema, WhereBuilder } from '../lib/pagination.js';
import { authorize, ROLES } from '../middleware/auth.js';
import { idParam, validate } from '../middleware/validate.js';
import { passwordRule } from './auth.js';

// User administration. Every route here is for super admins only.
export const router = Router();
router.use(authorize(ROLES.SUPER_ADMIN));

const roleEnum = z.enum(['super_admin', 'curator', 'visitor']);
const toUser = (u) => ({
  id: u.id,
  email: u.email,
  displayName: u.display_name,
  role: u.role,
  isActive: u.is_active,
  createdAt: u.created_at,
  lastLoginAt: u.last_login_at,
  museums: u.museums ?? [],
});

router.get(
  '/',
  validate({
    query: {
      ...paginationSchema,
      q: z.string().trim().max(80).optional(),
      role: roleEnum.optional(),
      status: z.enum(['active', 'inactive']).optional(),
      sort: z.enum(['newest', 'name', 'last_login']).default('newest'),
    },
  }),
  asyncHandler(async (req, res) => {
    const q = req.valid.query;
    const where = new WhereBuilder();
    where.add('(u.email ILIKE ? OR u.display_name ILIKE ?)', q.q && `%${q.q}%`);
    where.add('u.role = ?', q.role);
    if (q.status) where.raw(q.status === 'active' ? 'u.is_active' : 'NOT u.is_active');
    const order = { newest: 'u.created_at DESC', name: 'u.display_name ASC', last_login: 'u.last_login_at DESC NULLS LAST' }[q.sort];
    const { limit, offset } = pageClause(q);
    const total = (await db.one(`SELECT COUNT(*)::int AS n FROM users u ${where.sql}`, where.params)).n;
    const rows = await db.many(
      `SELECT u.id, u.email, u.display_name, u.role, u.is_active, u.created_at, u.last_login_at,
         COALESCE((SELECT json_agg(json_build_object('id', m.id, 'name', m.name) ORDER BY m.name)
                   FROM museum_staff ms JOIN museums m ON m.id = ms.museum_id WHERE ms.user_id = u.id), '[]') AS museums
       FROM users u ${where.sql} ORDER BY ${order}, u.id LIMIT ${limit} OFFSET ${offset}`,
      where.params,
    );
    res.json(pageResult(rows.map(toUser), total, q));
  }),
);

// Super admins create staff accounts directly (curators cannot self-register).
router.post(
  '/',
  validate({
    body: {
      email: z.string().trim().toLowerCase().email(),
      displayName: z.string().trim().min(2).max(40),
      password: passwordRule,
      role: roleEnum,
      museumIds: z.array(z.coerce.number().int().positive()).max(20).default([]),
    },
  }),
  asyncHandler(async (req, res) => {
    const b = req.valid.body;
    const hash = await bcrypt.hash(b.password, 12);
    const user = await db.tx(async (tx) => {
      const { rows } = await tx.query(
        `INSERT INTO users (email, display_name, password_hash, role) VALUES ($1, $2, $3, $4)
         RETURNING id, email, display_name, role, is_active, created_at, last_login_at`,
        [b.email, b.displayName, hash, b.role],
      );
      if (b.role === ROLES.CURATOR) {
        for (const museumId of b.museumIds) {
          await tx.query('INSERT INTO museum_staff (museum_id, user_id) VALUES ($1, $2)', [museumId, rows[0].id]);
        }
      }
      return rows[0];
    });
    res.status(201).json({ user: toUser(user) });
  }),
);

router.patch(
  '/:id',
  validate({ params: idParam(), body: { role: roleEnum.optional(), isActive: z.boolean().optional() } }),
  asyncHandler(async (req, res) => {
    const { id } = req.valid.params;
    const { role, isActive } = req.valid.body;
    if (role === undefined && isActive === undefined) throw badRequest('Nothing to update.');
    if (id === req.user.id && (role && role !== ROLES.SUPER_ADMIN || isActive === false)) {
      throw badRequest('You cannot demote or deactivate your own account.');
    }
    const user = await db.tx(async (tx) => {
      const { rows } = await tx.query(
        `UPDATE users SET role = COALESCE($2, role), is_active = COALESCE($3, is_active) WHERE id = $1
         RETURNING id, email, display_name, role, is_active, created_at, last_login_at`,
        [id, role ?? null, isActive ?? null],
      );
      if (!rows[0]) return null;
      if (rows[0].role !== ROLES.CURATOR) await tx.query('DELETE FROM museum_staff WHERE user_id = $1', [id]);
      // Deactivating or changing a role ends every session immediately.
      await tx.query('UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [id]);
      return rows[0];
    });
    if (!user) throw notFound('User');
    res.json({ user: toUser(user) });
  }),
);
