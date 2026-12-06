import {
  answerSchema,
  answersListSchema,
  artifactSchema,
  photoMetaSchema,
} from '@musequest/shared';
import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { uploadLimiter } from '../../config/rateLimits';
import { deps } from '../../deps';
import { matchAnswer, normalizeAnswer } from '../../lib/answerMatcher';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { logger } from '../../lib/logger';
import { pageArgs, pageMeta, pageQuery, sortParam } from '../../lib/pagination';
import { prisma } from '../../lib/prisma';
import { cleanOptional, cleanRequired, cleanText } from '../../lib/sanitize';
import { museumFromArtifact, museumFromParam, requireMuseumAccess } from '../../middleware/auth';
import { imageUpload } from '../../middleware/upload';
import { param, parse } from '../../middleware/validate';

// Staff: artifacts, photos and accepted answers (master doc 11.6).
export const artifactsRouter = Router();

const byMuseum = requireMuseumAccess(museumFromParam);
const byArtifact = requireMuseumAccess(museumFromArtifact);

const artifactDetailInclude = {
  photos: { orderBy: [{ isCover: 'desc' }, { createdAt: 'asc' }], select: { id: true, url: true, altText: true, isCover: true } },
  answers: { orderBy: [{ lang: 'asc' }, { text: 'asc' }], select: { id: true, text: true, lang: true } },
  _count: { select: { steps: true } },
} satisfies Prisma.ArtifactInclude;

type ArtifactDetail = Prisma.ArtifactGetPayload<{ include: typeof artifactDetailInclude }>;

function toArtifactDto(a: ArtifactDetail) {
  return {
    id: a.id,
    museumId: a.museumId,
    name: a.name,
    zone: a.zone,
    description: a.description,
    facts: a.facts,
    period: a.period,
    material: a.material,
    sourcesNote: a.sourcesNote,
    photos: a.photos,
    answers: a.answers,
    stepCount: a._count.steps,
  };
}

async function artifactDetail(id: string) {
  const a = await prisma.artifact.findUnique({ where: { id }, include: artifactDetailInclude });
  if (!a) throw notFound('Artifact not found', 'ARTIFACT_NOT_FOUND');
  return toArtifactDto(a);
}

function cleanArtifact(input: Partial<z.infer<typeof artifactSchema>>) {
  return {
    ...(input.name !== undefined ? { name: cleanRequired(input.name, 'name', 2) } : {}),
    ...(input.zone !== undefined ? { zone: cleanRequired(input.zone, 'zone', 2) } : {}),
    ...('description' in input ? { description: cleanOptional(input.description) ?? null } : {}),
    ...('facts' in input ? { facts: cleanOptional(input.facts) ?? null } : {}),
    ...('period' in input ? { period: cleanOptional(input.period) ?? null } : {}),
    ...('material' in input ? { material: cleanOptional(input.material) ?? null } : {}),
    ...('sourcesNote' in input ? { sourcesNote: cleanOptional(input.sourcesNote) ?? null } : {}),
  };
}

function duplicateName(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

const listQuery = z.object({
  q: z.string().trim().max(120).optional(),
  zone: z.string().trim().max(120).optional(),
  sort: sortParam(['name', 'zone', 'createdAt'] as const, 'name'),
  ...pageQuery,
});

artifactsRouter.get('/museums/:museumId/artifacts', byMuseum, async (req, res) => {
  const { q, zone, sort, page, pageSize } = parse(listQuery, req.query);
  const where: Prisma.ArtifactWhereInput = {
    museumId: req.museumId!,
    ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
    ...(zone ? { zone: { equals: zone, mode: 'insensitive' } } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.artifact.count({ where }),
    prisma.artifact.findMany({
      where,
      orderBy: [{ [sort.field]: sort.dir }, { id: 'asc' }],
      ...pageArgs(page, pageSize),
      select: {
        id: true,
        name: true,
        zone: true,
        period: true,
        photos: { orderBy: [{ isCover: 'desc' }, { createdAt: 'asc' }], take: 1, select: { url: true } },
        _count: { select: { photos: true, answers: true, steps: true } },
      },
    }),
  ]);
  res.json({
    data: rows.map((a) => ({
      id: a.id,
      name: a.name,
      zone: a.zone,
      period: a.period,
      coverUrl: a.photos[0]?.url ?? null,
      photoCount: a._count.photos,
      answerCount: a._count.answers,
      stepCount: a._count.steps,
    })),
    meta: pageMeta(page, pageSize, total),
  });
});

artifactsRouter.get('/museums/:museumId/zones', byMuseum, async (req, res) => {
  const rows = await prisma.artifact.findMany({
    where: { museumId: req.museumId! },
    distinct: ['zone'],
    select: { zone: true },
    orderBy: { zone: 'asc' },
  });
  res.json({ data: rows.map((r) => r.zone) });
});

artifactsRouter.post('/museums/:museumId/artifacts', byMuseum, async (req, res) => {
  const input = parse(artifactSchema, req.body);
  const data = cleanArtifact(input);
  if (!data.name || data.name.length < 2 || !data.zone || data.zone.length < 2) {
    throw badRequest('Invalid request', [{ path: 'name', message: 'Use plain text of at least 2 characters' }]);
  }
  try {
    const created = await prisma.artifact.create({
      data: { ...data, name: data.name, zone: data.zone, museumId: req.museumId! },
      select: { id: true },
    });
    res.status(201).json({ artifact: await artifactDetail(created.id) });
  } catch (err) {
    if (duplicateName(err)) throw conflict('An artifact with this name already exists in this museum', 'DUPLICATE_NAME');
    throw err;
  }
});

artifactsRouter.get('/artifacts/:artifactId', byArtifact, async (req, res) => {
  res.json({ artifact: await artifactDetail(param(req, 'artifactId')) });
});

artifactsRouter.patch('/artifacts/:artifactId', byArtifact, async (req, res) => {
  const input = parse(artifactSchema.partial(), req.body);
  try {
    await prisma.artifact.update({ where: { id: param(req, 'artifactId') }, data: cleanArtifact(input) });
  } catch (err) {
    if (duplicateName(err)) throw conflict('An artifact with this name already exists in this museum', 'DUPLICATE_NAME');
    throw err;
  }
  res.json({ artifact: await artifactDetail(param(req, 'artifactId')) });
});

artifactsRouter.delete('/artifacts/:artifactId', byArtifact, async (req, res) => {
  const id = param(req, 'artifactId');
  const steps = await prisma.questStep.count({ where: { artifactId: id } });
  if (steps > 0) throw conflict('This artifact is used in a trail step. Remove it from the trail first.', 'ARTIFACT_IN_USE');
  const photos = await prisma.artifactPhoto.findMany({ where: { artifactId: id }, select: { publicId: true } });
  await prisma.artifact.delete({ where: { id } });
  for (const p of photos) {
    await deps()
      .storage.remove(p.publicId)
      .catch((err) => logger.warn({ err, publicId: p.publicId }, 'Could not delete image from storage'));
  }
  res.status(204).end();
});

// ------------------------------------------------------------------ photos

artifactsRouter.post('/artifacts/:artifactId/photos', byArtifact, uploadLimiter, ...imageUpload, async (req, res) => {
  const { altText } = parse(photoMetaSchema, req.body);
  const artifactId = param(req, 'artifactId');
  const stored = await deps().storage.upload(req.file!.buffer, {
    folder: `musequest/${req.museumId}/artifacts`,
    mimeType: req.imageMime!,
  });
  const hasCover = await prisma.artifactPhoto.count({ where: { artifactId, isCover: true } });
  const photo = await prisma.artifactPhoto.create({
    data: { artifactId, url: stored.url, publicId: stored.publicId, altText: cleanText(altText), isCover: hasCover === 0 },
    select: { id: true, url: true, altText: true, isCover: true },
  });
  res.status(201).json({ photo });
});

const photoPatch = z
  .object({
    isCover: z.literal(true).optional(),
    altText: photoMetaSchema.shape.altText.optional(),
  })
  .refine((v) => v.isCover !== undefined || v.altText !== undefined, { message: 'Nothing to change' });

async function photoOf(artifactId: string, photoId: string) {
  const p = await prisma.artifactPhoto.findUnique({ where: { id: photoId } });
  if (!p || p.artifactId !== artifactId) throw notFound('Photo not found', 'PHOTO_NOT_FOUND');
  return p;
}

artifactsRouter.patch('/artifacts/:artifactId/photos/:photoId', byArtifact, async (req, res) => {
  const input = parse(photoPatch, req.body);
  const artifactId = param(req, 'artifactId');
  const photoId = param(req, 'photoId');
  await photoOf(artifactId, photoId);
  const photo = await prisma.$transaction(async (tx) => {
    if (input.isCover) {
      await tx.artifactPhoto.updateMany({ where: { artifactId, isCover: true }, data: { isCover: false } });
    }
    return tx.artifactPhoto.update({
      where: { id: photoId },
      data: {
        ...(input.isCover ? { isCover: true } : {}),
        ...(input.altText !== undefined ? { altText: cleanText(input.altText) } : {}),
      },
      select: { id: true, url: true, altText: true, isCover: true },
    });
  });
  res.json({ photo });
});

artifactsRouter.delete('/artifacts/:artifactId/photos/:photoId', byArtifact, async (req, res) => {
  const artifactId = param(req, 'artifactId');
  const photoId = param(req, 'photoId');
  const p = await photoOf(artifactId, photoId);
  await prisma.artifactPhoto.delete({ where: { id: photoId } });
  if (p.isCover) {
    const next = await prisma.artifactPhoto.findFirst({ where: { artifactId }, orderBy: { createdAt: 'asc' } });
    if (next) await prisma.artifactPhoto.update({ where: { id: next.id }, data: { isCover: true } });
  }
  await deps()
    .storage.remove(p.publicId)
    .catch((err) => logger.warn({ err, publicId: p.publicId }, 'Could not delete image from storage'));
  res.status(204).end();
});

// ------------------------------------------------------------------ accepted answers

artifactsRouter.put('/artifacts/:artifactId/answers', byArtifact, async (req, res) => {
  const { answers } = parse(answersListSchema, req.body);
  const artifactId = param(req, 'artifactId');
  const rows = answers.map((a, i) => {
    const text = cleanText(a.text);
    return { i, text, lang: a.lang, normalized: normalizeAnswer(text) };
  });
  const empty = rows.filter((r) => !r.normalized);
  if (empty.length) {
    throw badRequest(
      'Some answers are empty once common words are removed',
      empty.map((r) => ({ path: `answers.${r.i}.text`, message: 'Add the actual name' })),
    );
  }
  const seen = new Map<string, number>();
  const dupes: { path: string; message: string }[] = [];
  for (const r of rows) {
    if (seen.has(r.normalized)) {
      dupes.push({ path: `answers.${r.i}.text`, message: `Same as answer ${seen.get(r.normalized)! + 1} after normalization` });
    } else {
      seen.set(r.normalized, r.i);
    }
  }
  if (dupes.length) throw conflict('Two answers mean the same thing', 'DUPLICATE_ANSWER', dupes);

  await prisma.$transaction([
    prisma.artifactAnswer.deleteMany({ where: { artifactId } }),
    prisma.artifactAnswer.createMany({
      data: rows.map((r) => ({ artifactId, text: r.text, lang: r.lang, normalized: r.normalized.slice(0, 80) })),
    }),
  ]);
  const saved = await prisma.artifactAnswer.findMany({
    where: { artifactId },
    orderBy: [{ lang: 'asc' }, { text: 'asc' }],
    select: { id: true, text: true, lang: true },
  });
  res.json({ answers: saved });
});

artifactsRouter.post('/artifacts/:artifactId/answers/test', byArtifact, async (req, res) => {
  const { answer } = parse(answerSchema, req.body);
  const accepted = await prisma.artifactAnswer.findMany({
    where: { artifactId: param(req, 'artifactId') },
    select: { normalized: true },
  });
  res.json({ result: matchAnswer(answer, accepted.map((a) => a.normalized)) });
});
