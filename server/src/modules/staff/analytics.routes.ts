import { reportRequestSchema } from '@musequest/shared';
import type { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { deps } from '../../deps';
import { addDays, cairoDate, cairoDayStart, daysBetween, toIsoDate } from '../../lib/dates';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { logger } from '../../lib/logger';
import { pageArgs, pageMeta, pageQuery, sortParam } from '../../lib/pagination';
import { prisma } from '../../lib/prisma';
import { museumFromParam, museumFromReport, requireMuseumAccess } from '../../middleware/auth';
import { param, parse } from '../../middleware/validate';
import { buildOverview, overviewToCsv, type Overview } from '../analytics/analytics.service';
import { createCustomReport, reportListSelect, toReportListDto } from '../reports/reports.service';

// Staff analytics, visitor activity and reports (master doc 11.8).
export const analyticsRouter = Router();

const byMuseum = requireMuseumAccess(museumFromParam);
const byReport = requireMuseumAccess(museumFromReport);

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

const rangeQuery = z
  .object({ from: isoDate.optional(), to: isoDate.optional(), questId: z.string().uuid().optional() })
  .transform((v) => {
    const to = v.to ?? cairoDate();
    const from = v.from ?? addDays(to, -29);
    return { from, to, questId: v.questId };
  })
  .refine((v) => v.from <= v.to, { path: ['from'], message: 'from must be on or before to' })
  .refine((v) => daysBetween(v.from, v.to) <= 366, { path: ['to'], message: 'At most 366 days' });

analyticsRouter.get('/museums/:museumId/overview', byMuseum, async (req, res) => {
  const { from, to, questId } = parse(rangeQuery, req.query);
  if (questId) {
    const q = await prisma.quest.findUnique({ where: { id: questId }, select: { museumId: true } });
    if (!q || q.museumId !== req.museumId) throw notFound('Trail not found', 'QUEST_NOT_FOUND');
  }
  res.json(await buildOverview({ museumId: req.museumId!, from, to, questId }));
});

analyticsRouter.get('/museums/:museumId/activity-feed', byMuseum, async (req, res) => {
  const { limit } = parse(z.object({ limit: z.coerce.number().int().min(1).max(50).default(20) }), req.query);
  const events = await prisma.activityEvent.findMany({
    where: { museumId: req.museumId! },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit,
    select: {
      id: true,
      type: true,
      createdAt: true,
      user: { select: { displayName: true } },
      step: { select: { artifact: { select: { name: true } }, quest: { select: { title: true } } } },
    },
  });
  res.json({
    data: events.map((e) => ({
      id: e.id.toString(),
      type: e.type,
      createdAt: e.createdAt,
      visitorName: e.user.displayName,
      artifactName: e.step?.artifact.name ?? null,
      questTitle: e.step?.quest.title ?? null,
    })),
  });
});

const visitorsQuery = z
  .object({
    questId: z.string().uuid().optional(),
    status: z.enum(['IN_PROGRESS', 'COMPLETED']).optional(),
    from: isoDate.optional(),
    to: isoDate.optional(),
    q: z.string().trim().max(40).optional(),
    sort: sortParam(['visitorName', 'points', 'solved', 'startedAt', 'lastActivityAt'] as const, '-lastActivityAt'),
    ...pageQuery,
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, { path: ['from'], message: 'from must be on or before to' });

function visitorsOrder(sort: { field: string; dir: 'asc' | 'desc' }): Prisma.QuestProgressOrderByWithRelationInput {
  switch (sort.field) {
    case 'visitorName':
      return { user: { displayName: sort.dir } };
    case 'solved':
      return { completions: { _count: sort.dir } };
    case 'points':
      return { points: sort.dir };
    case 'startedAt':
      return { startedAt: sort.dir };
    default:
      return { lastActivityAt: sort.dir };
  }
}

analyticsRouter.get('/museums/:museumId/visitors', byMuseum, async (req, res) => {
  const { questId, status, from, to, q, sort, page, pageSize } = parse(visitorsQuery, req.query);
  const where: Prisma.QuestProgressWhereInput = {
    quest: { museumId: req.museumId! },
    ...(questId ? { questId } : {}),
    ...(status ? { status } : {}),
    ...(from || to
      ? {
          lastActivityAt: {
            ...(from ? { gte: cairoDayStart(from) } : {}),
            ...(to ? { lt: cairoDayStart(addDays(to, 1)) } : {}),
          },
        }
      : {}),
    ...(q ? { user: { displayName: { contains: q, mode: 'insensitive' } } } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.questProgress.count({ where }),
    prisma.questProgress.findMany({
      where,
      orderBy: [visitorsOrder(sort), { id: 'asc' }],
      ...pageArgs(page, pageSize),
      select: {
        id: true,
        questId: true,
        status: true,
        points: true,
        startedAt: true,
        lastActivityAt: true,
        user: { select: { displayName: true } },
        quest: { select: { title: true, _count: { select: { steps: true } } } },
        _count: { select: { completions: true, hintsUsed: true } },
      },
    }),
  ]);
  res.json({
    data: rows.map((r) => ({
      progressId: r.id,
      visitorName: r.user.displayName,
      questId: r.questId,
      questTitle: r.quest.title,
      status: r.status,
      solved: r._count.completions,
      total: r.quest._count.steps,
      points: r.points,
      hintsUsed: r._count.hintsUsed,
      startedAt: r.startedAt,
      lastActivityAt: r.lastActivityAt,
    })),
    meta: pageMeta(page, pageSize, total),
  });
});

// ------------------------------------------------------------------ reports

analyticsRouter.post('/museums/:museumId/reports', byMuseum, async (req, res) => {
  const { from, to } = parse(reportRequestSchema, req.body);
  if (from > cairoDate()) throw badRequest('Invalid request', [{ path: 'from', message: 'Pick a date that is not in the future' }]);
  const report = await createCustomReport(req.museumId!, req.user!.id, from, to);
  try {
    const jobId = await deps().jobs.enqueueReport(report.id);
    if (jobId) await prisma.report.update({ where: { id: report.id }, data: { jobId } });
  } catch (err) {
    logger.error({ err }, 'Could not enqueue report');
    await prisma.report.update({
      where: { id: report.id },
      data: { status: 'FAILED', error: 'Could not queue the report', finishedAt: new Date() },
    });
    throw err;
  }
  res.status(202).json({ reportId: report.id, status: 'QUEUED' });
});

const reportsQuery = z.object({ type: z.enum(['DAILY', 'CUSTOM']).optional(), ...pageQuery });

analyticsRouter.get('/museums/:museumId/reports', byMuseum, async (req, res) => {
  const { type, page, pageSize } = parse(reportsQuery, req.query);
  const where: Prisma.ReportWhereInput = { museumId: req.museumId!, ...(type ? { type } : {}) };
  const [total, rows] = await Promise.all([
    prisma.report.count({ where }),
    prisma.report.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      ...pageArgs(page, pageSize),
      select: reportListSelect,
    }),
  ]);
  res.json({ data: rows.map(toReportListDto), meta: pageMeta(page, pageSize, total) });
});

analyticsRouter.get('/reports/:reportId', byReport, async (req, res) => {
  const r = await prisma.report.findUniqueOrThrow({
    where: { id: param(req, 'reportId') },
    select: { ...reportListSelect, result: true, error: true },
  });
  res.json({ report: { ...toReportListDto(r), result: r.result ?? null, error: r.error } });
});

analyticsRouter.get('/reports/:reportId/download', byReport, async (req, res) => {
  const r = await prisma.report.findUniqueOrThrow({
    where: { id: param(req, 'reportId') },
    select: { type: true, status: true, result: true, rangeFrom: true, rangeTo: true, museum: { select: { name: true, slug: true } } },
  });
  if (r.status !== 'READY' || !r.result) throw conflict('This report is not ready yet', 'REPORT_NOT_READY');
  const from = toIsoDate(r.rangeFrom);
  const to = toIsoDate(r.rangeTo);
  const csv = overviewToCsv({ museumName: r.museum.name, from, to, type: r.type }, r.result as unknown as Overview);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="musequest-${r.museum.slug}-${from}-to-${to}.csv"`);
  res.send(`﻿${csv}`);
});
