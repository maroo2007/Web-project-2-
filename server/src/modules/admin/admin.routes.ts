import { createStaffSchema, museumSchema } from '@musequest/shared';
import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { uploadLimiter } from '../../config/rateLimits';
import { deps } from '../../deps';
import { addDays, cairoDate, cairoDayStart, TZ } from '../../lib/dates';
import { AppError, badRequest, conflict, notFound } from '../../lib/errors';
import { logger } from '../../lib/logger';
import { pageArgs, pageMeta, pageQuery, sortParam } from '../../lib/pagination';
import { prisma } from '../../lib/prisma';
import { cleanRequired } from '../../lib/sanitize';
import { authenticate, requireRole } from '../../middleware/auth';
import { imageUpload } from '../../middleware/upload';
import { param, parse } from '../../middleware/validate';
import { QUEUE_NAMES } from '../../jobs/boss';
import { hashPassword, revokeAllForUser } from '../auth/auth.service';
import { disconnectUsers } from '../../realtime';
import { museumSelect, toMuseumDto } from '../museums/museum.dto';
import { getUserDto, toUserDto, userSelect } from '../users/userDto';

// Super admin (master doc 11.9).
export const adminRouter = Router();
adminRouter.use(authenticate, requireRole('SUPER_ADMIN'));

// ------------------------------------------------------------------ stats

async function perDay(table: 'users' | 'step_completions', days: number) {
  const to = cairoDate();
  const from = addDays(to, -(days - 1));
  const start = cairoDayStart(from);
  const col = table === 'users' ? Prisma.sql`created_at` : Prisma.sql`completed_at`;
  const source =
    table === 'users'
      ? Prisma.sql`SELECT created_at AS ts FROM users WHERE role = 'VISITOR' AND created_at >= ${start}`
      : Prisma.sql`SELECT ${col} AS ts FROM step_completions WHERE completed_at >= ${start}`;
  return prisma.$queryRaw<{ date: string; count: number }[]>`
    WITH src AS (${source}),
    daily AS (
      SELECT ((ts AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date AS day, COUNT(*)::int AS count
      FROM src GROUP BY 1
    )
    SELECT to_char(d.day, 'YYYY-MM-DD') AS date, COALESCE(daily.count, 0)::int AS count
    FROM (SELECT generate_series(${from}::date, ${to}::date, interval '1 day')::date AS day) d
    LEFT JOIN daily ON daily.day = d.day
    ORDER BY d.day`;
}

adminRouter.get('/stats', async (_req, res) => {
  const [museums, visitors, curators, questsPublished, stepsSolved, questsCompleted, signupsPerDay, solvesPerDay] =
    await Promise.all([
      prisma.museum.count(),
      prisma.user.count({ where: { role: 'VISITOR' } }),
      prisma.user.count({ where: { role: 'CURATOR' } }),
      prisma.quest.count({ where: { status: 'PUBLISHED' } }),
      prisma.stepCompletion.count(),
      prisma.questProgress.count({ where: { status: 'COMPLETED' } }),
      perDay('users', 30),
      perDay('step_completions', 30),
    ]);
  res.json({
    totals: { museums, visitors, curators, questsPublished, stepsSolved, questsCompleted },
    signupsPerDay,
    solvesPerDay,
  });
});

// ------------------------------------------------------------------ jobs

async function pgbossAvailable(): Promise<boolean> {
  const rows = await prisma.$queryRaw<{ exists: boolean }[]>`
    SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'pgboss' AND table_name = 'job') AS exists`;
  return Boolean(rows[0]?.exists);
}

adminRouter.get('/jobs', async (_req, res) => {
  const empty = { created: 0, active: 0, completed: 0, failed: 0, retry: 0 };
  if (!(await pgbossAvailable())) {
    res.json({ queues: QUEUE_NAMES.map((name) => ({ name, ...empty })), recent: [] });
    return;
  }
  const [counts, recent] = await Promise.all([
    prisma.$queryRaw<{ name: string; state: string; count: number }[]>`
      SELECT name, state::text AS state, COUNT(*)::int AS count
      FROM pgboss.job WHERE name IN (${Prisma.join(QUEUE_NAMES)})
      GROUP BY name, state`,
    prisma.$queryRaw<
      { id: string; name: string; state: string; created_on: Date; started_on: Date | null; completed_on: Date | null }[]
    >`
      SELECT id::text AS id, name, state::text AS state, created_on, started_on, completed_on
      FROM pgboss.job WHERE name IN (${Prisma.join(QUEUE_NAMES)})
      ORDER BY created_on DESC LIMIT 10`,
  ]);
  const queues = QUEUE_NAMES.map((name) => {
    const q: Record<string, number | string> = { name, ...empty };
    for (const c of counts.filter((x) => x.name === name)) {
      if (c.state in empty) q[c.state] = c.count;
    }
    return q;
  });
  res.json({
    queues,
    recent: recent.map((j) => ({
      id: j.id,
      name: j.name,
      state: j.state,
      createdOn: j.created_on,
      startedOn: j.started_on,
      completedOn: j.completed_on,
      durationMs: j.started_on && j.completed_on ? j.completed_on.getTime() - j.started_on.getTime() : null,
    })),
  });
});

adminRouter.post('/jobs/:jobId/retry', async (req, res) => {
  const jobId = parse(z.string().uuid('Unknown job'), param(req, 'jobId'));
  const retry = deps().jobs.retry;
  if (!retry) throw new AppError(503, 'JOBS_UNAVAILABLE', 'The job queue is not running');
  const job = await retry(jobId);
  if (!job) throw notFound('Job not found', 'JOB_NOT_FOUND');
  res.json({ job });
});

// ------------------------------------------------------------------ users

const usersQuery = z.object({
  q: z.string().trim().max(120).optional(),
  role: z.enum(['SUPER_ADMIN', 'CURATOR', 'VISITOR']).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  sort: sortParam(['displayName', 'email', 'role', 'createdAt'] as const, '-createdAt'),
  ...pageQuery,
});

adminRouter.get('/users', async (req, res) => {
  const { q, role, status, sort, page, pageSize } = parse(usersQuery, req.query);
  const where: Prisma.UserWhereInput = {
    ...(role ? { role } : {}),
    ...(status ? { isActive: status === 'active' } : {}),
    ...(q
      ? {
          OR: [
            { displayName: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: [{ [sort.field]: sort.dir }, { id: 'asc' }],
      ...pageArgs(page, pageSize),
      select: userSelect,
    }),
  ]);
  res.json({ data: rows.map(toUserDto), meta: pageMeta(page, pageSize, total) });
});

async function assertMuseumsExist(ids: string[]) {
  if (!ids.length) return;
  const found = await prisma.museum.count({ where: { id: { in: ids } } });
  if (found !== new Set(ids).size) throw badRequest('Invalid request', [{ path: 'museumIds', message: 'Unknown museum' }]);
}

adminRouter.post('/users', async (req, res) => {
  const input = parse(createStaffSchema, req.body);
  const museumIds = [...new Set(input.museumIds ?? [])];
  if (museumIds.length && input.role !== 'CURATOR') {
    throw badRequest('Invalid request', [{ path: 'museumIds', message: 'Only curators are assigned to museums' }]);
  }
  await assertMuseumsExist(museumIds);
  if (await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } })) {
    throw conflict('An account with this email already exists', 'EMAIL_TAKEN');
  }
  const user = await prisma.user.create({
    data: {
      displayName: cleanRequired(input.displayName, 'displayName', 2),
      email: input.email,
      passwordHash: await hashPassword(input.password),
      role: input.role,
      curatedMuseums: { create: museumIds.map((museumId) => ({ museumId })) },
    },
    select: { id: true },
  });
  res.status(201).json({ user: await getUserDto(user.id) });
});

function assertNotSelf(actorId: string, targetId: string) {
  if (actorId === targetId) throw conflict("You can't change your own role or status", 'CANNOT_CHANGE_SELF');
}

adminRouter.patch('/users/:userId/role', async (req, res) => {
  const { role } = parse(z.object({ role: z.enum(['SUPER_ADMIN', 'CURATOR', 'VISITOR']) }), req.body);
  const userId = param(req, 'userId');
  assertNotSelf(req.user!.id, userId);
  const target = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!target) throw notFound('User not found', 'USER_NOT_FOUND');
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { role } });
    if (role !== 'CURATOR') await tx.museumCurator.deleteMany({ where: { userId } });
  });
  // Sign the user out everywhere: their next request and their open sockets see the new role.
  await revokeAllForUser(userId);
  disconnectUsers([userId]);
  res.json({ user: await getUserDto(userId) });
});

adminRouter.patch('/users/:userId/status', async (req, res) => {
  const { isActive } = parse(z.object({ isActive: z.boolean() }), req.body);
  const userId = param(req, 'userId');
  assertNotSelf(req.user!.id, userId);
  const target = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!target) throw notFound('User not found', 'USER_NOT_FOUND');
  await prisma.user.update({ where: { id: userId }, data: { isActive } });
  if (!isActive) {
    await revokeAllForUser(userId);
    disconnectUsers([userId]);
  }
  res.json({ user: await getUserDto(userId) });
});

// ------------------------------------------------------------------ museums

const adminMuseumSelect = {
  ...museumSelect,
  curators: {
    select: { user: { select: { id: true, displayName: true } } },
    orderBy: { user: { displayName: 'asc' } },
  },
} satisfies Prisma.MuseumSelect;

type AdminMuseumRow = Prisma.MuseumGetPayload<{ select: typeof adminMuseumSelect }>;

function toAdminMuseumDto(m: AdminMuseumRow) {
  return { ...toMuseumDto(m), isActive: m.isActive, curators: m.curators.map((c) => c.user) };
}

async function adminMuseum(id: string) {
  const m = await prisma.museum.findUnique({ where: { id }, select: adminMuseumSelect });
  if (!m) throw notFound('Museum not found', 'MUSEUM_NOT_FOUND');
  return toAdminMuseumDto(m);
}

const museumsQuery = z.object({
  q: z.string().trim().max(120).optional(),
  city: z.string().trim().max(80).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  sort: sortParam(['name', 'city', 'createdAt'] as const, 'name'),
  ...pageQuery,
});

adminRouter.get('/museums', async (req, res) => {
  const { q, city, status, sort, page, pageSize } = parse(museumsQuery, req.query);
  const where: Prisma.MuseumWhereInput = {
    ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
    ...(city ? { city: { equals: city, mode: 'insensitive' } } : {}),
    ...(status ? { isActive: status === 'active' } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.museum.count({ where }),
    prisma.museum.findMany({
      where,
      orderBy: [{ [sort.field]: sort.dir }, { id: 'asc' }],
      ...pageArgs(page, pageSize),
      select: adminMuseumSelect,
    }),
  ]);
  res.json({ data: rows.map(toAdminMuseumDto), meta: pageMeta(page, pageSize, total) });
});

function slugTaken(err: unknown) {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

adminRouter.post('/museums', async (req, res) => {
  const input = parse(museumSchema, req.body);
  try {
    const m = await prisma.museum.create({
      data: {
        name: cleanRequired(input.name, 'name', 2),
        slug: input.slug,
        city: cleanRequired(input.city, 'city', 2),
        description: cleanRequired(input.description, 'description', 20),
        isActive: input.isActive,
      },
      select: { id: true },
    });
    res.status(201).json({ museum: await adminMuseum(m.id) });
  } catch (err) {
    if (slugTaken(err)) throw conflict('That slug is already used by another museum', 'SLUG_TAKEN');
    throw err;
  }
});

adminRouter.get('/museums/:museumId', async (req, res) => {
  res.json({ museum: await adminMuseum(param(req, 'museumId')) });
});

adminRouter.patch('/museums/:museumId', async (req, res) => {
  const input = parse(museumSchema.partial(), req.body);
  const id = param(req, 'museumId');
  await adminMuseum(id);
  try {
    await prisma.museum.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: cleanRequired(input.name, 'name', 2) } : {}),
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.city !== undefined ? { city: cleanRequired(input.city, 'city', 2) } : {}),
        ...(input.description !== undefined ? { description: cleanRequired(input.description, 'description', 20) } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });
  } catch (err) {
    if (slugTaken(err)) throw conflict('That slug is already used by another museum', 'SLUG_TAKEN');
    throw err;
  }
  res.json({ museum: await adminMuseum(id) });
});

adminRouter.post('/museums/:museumId/cover', uploadLimiter, ...imageUpload, async (req, res) => {
  const id = param(req, 'museumId');
  const before = await prisma.museum.findUnique({ where: { id }, select: { coverPublicId: true } });
  if (!before) throw notFound('Museum not found', 'MUSEUM_NOT_FOUND');
  const stored = await deps().storage.upload(req.file!.buffer, {
    folder: `musequest/${id}/cover`,
    mimeType: req.imageMime!,
  });
  await prisma.museum.update({ where: { id }, data: { coverUrl: stored.url, coverPublicId: stored.publicId } });
  if (before.coverPublicId) {
    await deps()
      .storage.remove(before.coverPublicId)
      .catch((err) => logger.warn({ err }, 'Could not delete old cover'));
  }
  res.json({ museum: await adminMuseum(id) });
});

adminRouter.put('/museums/:museumId/curators', async (req, res) => {
  const { userIds } = parse(z.object({ userIds: z.array(z.string().uuid()).max(50) }), req.body);
  const id = param(req, 'museumId');
  await adminMuseum(id);
  const ids = [...new Set(userIds)];
  const curators = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, role: true } });
  const bad = ids.filter((u) => curators.find((c) => c.id === u)?.role !== 'CURATOR');
  if (bad.length) {
    throw badRequest(
      'Only users with the CURATOR role can run a museum',
      bad.map((u) => ({ path: 'userIds', message: `${u} is not a curator` })),
    );
  }
  const removed = await prisma.museumCurator.findMany({
    where: { museumId: id, userId: { notIn: ids } },
    select: { userId: true },
  });
  await prisma.$transaction([
    prisma.museumCurator.deleteMany({ where: { museumId: id, userId: { notIn: ids } } }),
    prisma.museumCurator.createMany({
      data: ids.map((userId) => ({ museumId: id, userId })),
      skipDuplicates: true,
    }),
  ]);
  disconnectUsers(removed.map((r) => r.userId));
  res.json({ museum: await adminMuseum(id) });
});
