import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { db } from '../db.js';
import { asyncHandler, badRequest, notFound } from '../lib/errors.js';
import { pageClause, pageResult, paginationSchema, WhereBuilder } from '../lib/pagination.js';
import { assertMuseumAccess, authorize, museumAccess, ROLES } from '../middleware/auth.js';
import { idParam, validate } from '../middleware/validate.js';
import { patchOf } from '../lib/schema.js';
import { storeArtifactImage } from '../services/storage.js';

export const router = Router();
const staff = authorize(ROLES.CURATOR, ROLES.SUPER_ADMIN);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024, files: 1 } });

const artifactBody = {
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,20}$/, 'Use 3-20 capital letters, numbers or dashes.'),
  name: z.string().trim().min(2).max(120),
  era: z.string().trim().max(80).default(''),
  gallery: z.string().trim().max(80).default(''),
  description: z.string().trim().max(1500).default(''),
};

export const toArtifact = (a) => ({
  id: a.id,
  museumId: a.museum_id,
  code: a.code,
  name: a.name,
  era: a.era,
  gallery: a.gallery,
  description: a.description,
  imageUrl: a.image_url,
  scans: a.scans ?? undefined,
  updatedAt: a.updated_at,
});

async function loadOwned(user, id) {
  const a = await db.one('SELECT * FROM artifacts WHERE id = $1', [id]);
  if (!a) throw notFound('Artifact');
  await assertMuseumAccess(user, a.museum_id);
  return a;
}

router.get(
  '/museums/:museumId/artifacts',
  staff,
  validate({
    params: idParam('museumId'),
    query: {
      ...paginationSchema,
      q: z.string().trim().max(80).optional(),
      gallery: z.string().trim().max(80).optional(),
      era: z.string().trim().max(80).optional(),
      sort: z.enum(['code', 'name', 'scans']).default('code'),
    },
  }),
  museumAccess(),
  asyncHandler(async (req, res) => {
    const q = req.valid.query;
    const where = new WhereBuilder([req.valid.params.museumId]).raw('a.museum_id = $1');
    where.add('(a.name ILIKE ? OR a.code ILIKE ?)', q.q && `%${q.q}%`);
    where.add('a.gallery = ?', q.gallery);
    where.add('a.era = ?', q.era);
    const order = { code: 'a.code', name: 'a.name', scans: 'scans DESC, a.code' }[q.sort];
    const { limit, offset } = pageClause(q);
    const total = (await db.one(`SELECT COUNT(*)::int AS n FROM artifacts a ${where.sql}`, where.params)).n;
    const rows = await db.many(
      `SELECT a.*, (SELECT COUNT(*)::int FROM scan_events s WHERE s.artifact_id = a.id) AS scans
       FROM artifacts a ${where.sql} ORDER BY ${order} LIMIT ${limit} OFFSET ${offset}`,
      where.params,
    );
    const facets = await db.one(
      `SELECT COALESCE(array_agg(DISTINCT gallery) FILTER (WHERE gallery <> ''), '{}') AS galleries,
              COALESCE(array_agg(DISTINCT era) FILTER (WHERE era <> ''), '{}') AS eras
       FROM artifacts WHERE museum_id = $1`,
      [req.valid.params.museumId],
    );
    res.json({ ...pageResult(rows.map(toArtifact), total, q), facets });
  }),
);

router.post(
  '/museums/:museumId/artifacts',
  staff,
  validate({ params: idParam('museumId'), body: artifactBody }),
  museumAccess(),
  asyncHandler(async (req, res) => {
    const b = req.valid.body;
    const a = await db.one(
      `INSERT INTO artifacts (museum_id, code, name, era, gallery, description, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [req.valid.params.museumId, b.code, b.name, b.era, b.gallery, b.description, req.user.id],
    );
    res.status(201).json({ artifact: toArtifact(a) });
  }),
);

router.patch(
  '/artifacts/:id',
  staff,
  validate({ params: idParam(), body: patchOf(artifactBody) }),
  asyncHandler(async (req, res) => {
    await loadOwned(req.user, req.valid.params.id);
    const b = req.valid.body;
    const sets = [];
    const params = [req.valid.params.id];
    for (const col of ['code', 'name', 'era', 'gallery', 'description']) {
      if (b[col] === undefined) continue;
      params.push(b[col]);
      sets.push(`${col} = $${params.length}`);
    }
    if (!sets.length) throw badRequest('Nothing to update.');
    const a = await db.one(`UPDATE artifacts SET ${sets.join(', ')}, updated_at = now() WHERE id = $1 RETURNING *`, params);
    res.json({ artifact: toArtifact(a) });
  }),
);

router.delete(
  '/artifacts/:id',
  staff,
  validate({ params: idParam() }),
  asyncHandler(async (req, res) => {
    await loadOwned(req.user, req.valid.params.id);
    await db.query('DELETE FROM artifacts WHERE id = $1', [req.valid.params.id]);
    res.status(204).end();
  }),
);

// Cloud upload: multipart "image" field, stored in Vercel Blob in production.
router.post(
  '/artifacts/:id/image',
  staff,
  validate({ params: idParam() }),
  upload.single('image'),
  asyncHandler(async (req, res) => {
    const a = await loadOwned(req.user, req.valid.params.id);
    if (!req.file) throw badRequest('Choose an image to upload.');
    const url = await storeArtifactImage({ museumId: a.museum_id, artifactId: a.id, buffer: req.file.buffer });
    const updated = await db.one('UPDATE artifacts SET image_url = $2, updated_at = now() WHERE id = $1 RETURNING *', [
      a.id,
      url,
    ]);
    res.status(201).json({ artifact: toArtifact(updated) });
  }),
);
