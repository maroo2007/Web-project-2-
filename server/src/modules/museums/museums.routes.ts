import type { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { notFound } from '../../lib/errors';
import { pageArgs, pageMeta, pageQuery, sortParam } from '../../lib/pagination';
import { prisma } from '../../lib/prisma';
import { optionalAuth } from '../../middleware/auth';
import { param, parse } from '../../middleware/validate';
import { getLeaderboard } from '../leaderboard/leaderboard.service';
import { museumSelect, toMuseumDto } from './museum.dto';

export const museumsRouter = Router();

const listQuery = z.object({
  q: z.string().trim().max(120).optional(),
  city: z.string().trim().max(80).optional(),
  sort: sortParam(['name', 'createdAt'] as const, 'name'),
  ...pageQuery,
});

museumsRouter.get('/', async (req, res) => {
  const { q, city, sort, page, pageSize } = parse(listQuery, req.query);
  const where: Prisma.MuseumWhereInput = {
    isActive: true,
    ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
    ...(city ? { city: { equals: city, mode: 'insensitive' } } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.museum.count({ where }),
    prisma.museum.findMany({
      where,
      select: museumSelect,
      orderBy: [{ [sort.field]: sort.dir }, { id: 'asc' }],
      ...pageArgs(page, pageSize),
    }),
  ]);
  res.json({ data: rows.map(toMuseumDto), meta: pageMeta(page, pageSize, total) });
});

museumsRouter.get('/cities', async (_req, res) => {
  const rows = await prisma.museum.findMany({
    where: { isActive: true },
    distinct: ['city'],
    select: { city: true },
    orderBy: { city: 'asc' },
  });
  res.json({ data: rows.map((r) => r.city) });
});

async function activeMuseumBySlug(slug: string) {
  const m = await prisma.museum.findUnique({ where: { slug }, select: museumSelect });
  if (!m || !m.isActive) throw notFound('Museum not found', 'MUSEUM_NOT_FOUND');
  return m;
}

museumsRouter.get('/:slug', async (req, res) => {
  const m = await activeMuseumBySlug(param(req, 'slug'));
  res.json({ museum: toMuseumDto(m) });
});

museumsRouter.get('/:slug/quests', optionalAuth, async (req, res) => {
  const m = await activeMuseumBySlug(param(req, 'slug'));
  const quests = await prisma.quest.findMany({
    where: { museumId: m.id, status: 'PUBLISHED' },
    orderBy: [{ publishedAt: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      title: true,
      description: true,
      badge: { select: { name: true, imageUrl: true } },
      _count: { select: { steps: true } },
    },
  });
  const isVisitor = req.user?.role === 'VISITOR';
  const mine = isVisitor
    ? await prisma.questProgress.findMany({
        where: { userId: req.user!.id, questId: { in: quests.map((q) => q.id) } },
        select: { questId: true, status: true, _count: { select: { completions: true } } },
      })
    : [];
  const byQuest = new Map(mine.map((p) => [p.questId, p]));
  res.json({
    data: quests.map((q) => {
      const p = byQuest.get(q.id);
      return {
        id: q.id,
        title: q.title,
        description: q.description,
        stepCount: q._count.steps,
        badge: { name: q.badge?.name ?? q.title, imageUrl: q.badge?.imageUrl ?? null },
        myStatus: p ? p.status : null,
        mySolved: p ? p._count.completions : null,
      };
    }),
  });
});

const limitQuery = z.object({ limit: z.coerce.number().int().min(1).max(50).default(10) });

museumsRouter.get('/:slug/leaderboard', async (req, res) => {
  const m = await activeMuseumBySlug(param(req, 'slug'));
  const { limit } = parse(limitQuery, req.query);
  res.json({ data: await getLeaderboard(limit, m.id) });
});

export const leaderboardRouter = Router();

leaderboardRouter.get('/', async (req, res) => {
  const { limit } = parse(limitQuery.extend({ scope: z.enum(['global']).default('global') }), req.query);
  res.json({ data: await getLeaderboard(limit) });
});
