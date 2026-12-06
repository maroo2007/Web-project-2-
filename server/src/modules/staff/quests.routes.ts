import { questSchema, questStepsSchema } from '@musequest/shared';
import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { uploadLimiter } from '../../config/rateLimits';
import { deps } from '../../deps';
import { badRequest, conflict, notFound, type ErrorDetail } from '../../lib/errors';
import { logger } from '../../lib/logger';
import { pageArgs, pageMeta, pageQuery, sortParam } from '../../lib/pagination';
import { prisma } from '../../lib/prisma';
import { cleanOptional, cleanRequired } from '../../lib/sanitize';
import { museumFromParam, museumFromQuest, requireMuseumAccess } from '../../middleware/auth';
import { imageUpload } from '../../middleware/upload';
import { param, parse } from '../../middleware/validate';

// Staff: quest (trail) builder and publishing (master doc 11.7).
export const staffQuestsRouter = Router();

const byMuseum = requireMuseumAccess(museumFromParam);
const byQuest = requireMuseumAccess(museumFromQuest);

export const MIN_STEPS_TO_PUBLISH = 3;

async function questDetail(id: string) {
  const q = await prisma.quest.findUnique({
    where: { id },
    include: {
      badge: { select: { name: true, imageUrl: true } },
      steps: { orderBy: { position: 'asc' }, include: { artifact: { select: { name: true } } } },
      _count: { select: { progress: { where: { status: 'IN_PROGRESS' } } } },
    },
  });
  if (!q) throw notFound('Trail not found', 'QUEST_NOT_FOUND');
  return {
    id: q.id,
    museumId: q.museumId,
    title: q.title,
    description: q.description,
    status: q.status,
    publishedAt: q.publishedAt,
    badge: { name: q.badge?.name ?? q.title, imageUrl: q.badge?.imageUrl ?? null },
    inProgressCount: q._count.progress,
    steps: q.steps.map((s) => ({
      id: s.id,
      position: s.position,
      artifactId: s.artifactId,
      artifactName: s.artifact.name,
      riddle: s.riddle,
      hint: s.hint,
      nextClue: s.nextClue,
    })),
  };
}

const listQuery = z.object({
  status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
  q: z.string().trim().max(120).optional(),
  sort: sortParam(['title', 'createdAt', 'updatedAt'] as const, '-updatedAt'),
  ...pageQuery,
});

staffQuestsRouter.get('/museums/:museumId/quests', byMuseum, async (req, res) => {
  const { status, q, sort, page, pageSize } = parse(listQuery, req.query);
  const where: Prisma.QuestWhereInput = {
    museumId: req.museumId!,
    ...(status ? { status } : {}),
    ...(q ? { title: { contains: q, mode: 'insensitive' } } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.quest.count({ where }),
    prisma.quest.findMany({
      where,
      orderBy: [{ [sort.field]: sort.dir }, { id: 'asc' }],
      ...pageArgs(page, pageSize),
      include: {
        badge: { select: { name: true, imageUrl: true } },
        _count: { select: { steps: true, progress: true } },
      },
    }),
  ]);
  res.json({
    data: rows.map((r) => ({
      id: r.id,
      title: r.title,
      status: r.status,
      stepCount: r._count.steps,
      startedCount: r._count.progress,
      badge: { name: r.badge?.name ?? r.title, imageUrl: r.badge?.imageUrl ?? null },
      publishedAt: r.publishedAt,
      updatedAt: r.updatedAt,
    })),
    meta: pageMeta(page, pageSize, total),
  });
});

staffQuestsRouter.post('/museums/:museumId/quests', byMuseum, async (req, res) => {
  const input = parse(questSchema, req.body);
  const quest = await prisma.quest.create({
    data: {
      museumId: req.museumId!,
      title: cleanRequired(input.title, 'title', 3),
      description: cleanRequired(input.description, 'description', 10),
      status: 'DRAFT',
      badge: { create: { name: cleanRequired(input.badgeName, 'badgeName', 2) } },
    },
    select: { id: true },
  });
  res.status(201).json({ quest: await questDetail(quest.id) });
});

staffQuestsRouter.get('/quests/:questId', byQuest, async (req, res) => {
  res.json({ quest: await questDetail(param(req, 'questId')) });
});

staffQuestsRouter.patch('/quests/:questId', byQuest, async (req, res) => {
  const input = parse(questSchema.partial(), req.body);
  const id = param(req, 'questId');
  await prisma.$transaction(async (tx) => {
    await tx.quest.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: cleanRequired(input.title, 'title', 3) } : {}),
        ...(input.description !== undefined ? { description: cleanRequired(input.description, 'description', 10) } : {}),
      },
    });
    if (input.badgeName !== undefined) {
      const name = cleanRequired(input.badgeName, 'badgeName', 2);
      await tx.badge.upsert({ where: { questId: id }, create: { questId: id, name }, update: { name } });
    }
  });
  res.json({ quest: await questDetail(id) });
});

staffQuestsRouter.post('/quests/:questId/badge-image', byQuest, uploadLimiter, ...imageUpload, async (req, res) => {
  const id = param(req, 'questId');
  const quest = await prisma.quest.findUniqueOrThrow({ where: { id }, select: { title: true } });
  const stored = await deps().storage.upload(req.file!.buffer, {
    folder: `musequest/${req.museumId}/badges`,
    mimeType: req.imageMime!,
  });
  const previous = await prisma.badge.findUnique({ where: { questId: id }, select: { imagePublicId: true } });
  const badge = await prisma.badge.upsert({
    where: { questId: id },
    create: { questId: id, name: quest.title.slice(0, 80), imageUrl: stored.url, imagePublicId: stored.publicId },
    update: { imageUrl: stored.url, imagePublicId: stored.publicId },
    select: { name: true, imageUrl: true },
  });
  if (previous?.imagePublicId) {
    await deps()
      .storage.remove(previous.imagePublicId)
      .catch((err) => logger.warn({ err }, 'Could not delete old badge image'));
  }
  res.json({ badge });
});

/**
 * Replaces the ordered steps. Positions come from array order. Existing steps
 * are matched by artifact and updated in place so visitors' history stays valid.
 * A published trail with visitors in progress can only have its texts edited.
 */
staffQuestsRouter.put('/quests/:questId/steps', byQuest, async (req, res) => {
  const { steps } = parse(questStepsSchema, req.body);
  const questId = param(req, 'questId');
  const quest = await prisma.quest.findUniqueOrThrow({
    where: { id: questId },
    include: {
      steps: { orderBy: { position: 'asc' } },
      _count: { select: { progress: { where: { status: 'IN_PROGRESS' } } } },
    },
  });

  const artifactIds = steps.map((s) => s.artifactId);
  const owned = await prisma.artifact.findMany({
    where: { id: { in: artifactIds }, museumId: quest.museumId },
    select: { id: true },
  });
  const ownedSet = new Set(owned.map((a) => a.id));
  const foreign: ErrorDetail[] = steps
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => !ownedSet.has(s.artifactId))
    .map(({ i }) => ({ path: `steps.${i}.artifactId`, message: 'Choose an artifact from this museum' }));
  if (foreign.length) throw badRequest('Invalid request', foreign);

  const sameStructure =
    quest.steps.length === steps.length && quest.steps.every((s, i) => s.artifactId === steps[i].artifactId);
  if (!sameStructure && quest.status === 'PUBLISHED' && quest._count.progress > 0) {
    throw conflict(
      'Visitors are playing this trail. You can edit riddles and hints, but not add, remove or reorder steps.',
      'QUEST_IN_PROGRESS',
    );
  }

  const existingByArtifact = new Map(quest.steps.map((s) => [s.artifactId, s]));
  const keep = new Set(artifactIds);
  try {
    await prisma.$transaction(async (tx) => {
      const removed = quest.steps.filter((s) => !keep.has(s.artifactId));
      if (removed.length) await tx.questStep.deleteMany({ where: { id: { in: removed.map((s) => s.id) } } });
      // Park kept steps on temporary positions so the (quest, position) unique index never collides.
      await tx.questStep.updateMany({ where: { questId }, data: { position: { increment: 10_000 } } });
      for (const [i, s] of steps.entries()) {
        const data = {
          position: i + 1,
          riddle: cleanRequired(s.riddle, 'riddle', 20),
          hint: cleanRequired(s.hint, 'hint', 5),
          nextClue: cleanOptional(s.nextClue) ?? null,
        };
        const existing = existingByArtifact.get(s.artifactId);
        if (existing) await tx.questStep.update({ where: { id: existing.id }, data });
        else await tx.questStep.create({ data: { ...data, questId, artifactId: s.artifactId } });
      }
      await tx.quest.update({ where: { id: questId }, data: { updatedAt: new Date() } });
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
      throw conflict('Visitors have already solved a step you removed, so it has to stay.', 'STEP_HAS_HISTORY');
    }
    throw err;
  }
  res.json({ quest: await questDetail(questId) });
});

staffQuestsRouter.post('/quests/:questId/publish', byQuest, async (req, res) => {
  const questId = param(req, 'questId');
  const quest = await prisma.quest.findUniqueOrThrow({
    where: { id: questId },
    include: {
      badge: true,
      steps: {
        orderBy: { position: 'asc' },
        include: { artifact: { select: { name: true, _count: { select: { answers: true } } } } },
      },
    },
  });
  const missing: ErrorDetail[] = [];
  if (quest.steps.length < MIN_STEPS_TO_PUBLISH) {
    missing.push({ path: 'steps', message: `Add at least ${MIN_STEPS_TO_PUBLISH} steps (this trail has ${quest.steps.length})` });
  }
  quest.steps.forEach((s, i) => {
    if (!s.riddle || s.riddle.trim().length < 20) missing.push({ path: `steps.${i}.riddle`, message: `Step ${i + 1} needs a riddle` });
    if (!s.hint || s.hint.trim().length < 5) missing.push({ path: `steps.${i}.hint`, message: `Step ${i + 1} needs a hint` });
    if (s.artifact._count.answers === 0) {
      missing.push({
        path: `steps.${i}.artifactId`,
        message: `"${s.artifact.name}" has no accepted answers yet`,
      });
    }
  });
  if (!quest.badge?.name) missing.push({ path: 'badgeName', message: 'Name the badge' });
  if (missing.length) throw badRequest('This trail is not ready to publish yet', missing, 'PUBLISH_REQUIREMENTS');

  await prisma.quest.update({ where: { id: questId }, data: { status: 'PUBLISHED', publishedAt: new Date() } });
  res.json({ quest: await questDetail(questId) });
});

staffQuestsRouter.post('/quests/:questId/unpublish', byQuest, async (req, res) => {
  const questId = param(req, 'questId');
  await prisma.quest.update({ where: { id: questId }, data: { status: 'DRAFT', publishedAt: null } });
  res.json({ quest: await questDetail(questId) });
});

staffQuestsRouter.delete('/quests/:questId', byQuest, async (req, res) => {
  const questId = param(req, 'questId');
  const quest = await prisma.quest.findUniqueOrThrow({
    where: { id: questId },
    include: { badge: { select: { imagePublicId: true } }, _count: { select: { progress: true } } },
  });
  if (quest.status !== 'DRAFT' || quest._count.progress > 0) {
    throw conflict('Only draft trails that no visitor has started can be deleted', 'QUEST_NOT_DELETABLE');
  }
  await prisma.quest.delete({ where: { id: questId } });
  if (quest.badge?.imagePublicId) {
    await deps()
      .storage.remove(quest.badge.imagePublicId)
      .catch((err) => logger.warn({ err }, 'Could not delete badge image'));
  }
  res.status(204).end();
});
