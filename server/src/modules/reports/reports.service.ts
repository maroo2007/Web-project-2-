import type { Prisma } from '@prisma/client';
import { addDays, cairoDate, dateOnly, toIsoDate } from '../../lib/dates';
import { logger } from '../../lib/logger';
import { prisma } from '../../lib/prisma';
import { emitReportEvent, notifyUser } from '../../realtime';
import { buildOverview, type Overview } from '../analytics/analytics.service';

export const reportListSelect = {
  id: true,
  museumId: true,
  type: true,
  rangeFrom: true,
  rangeTo: true,
  status: true,
  createdAt: true,
  finishedAt: true,
  requester: { select: { displayName: true } },
} satisfies Prisma.ReportSelect;

type ReportRow = Prisma.ReportGetPayload<{ select: typeof reportListSelect }>;

/** rangeFrom / rangeTo are calendar days, returned as YYYY-MM-DD. */
export function toReportListDto(r: ReportRow) {
  return {
    id: r.id,
    type: r.type,
    rangeFrom: toIsoDate(r.rangeFrom),
    rangeTo: toIsoDate(r.rangeTo),
    status: r.status,
    createdAt: r.createdAt,
    finishedAt: r.finishedAt,
    requestedBy: r.requester ? { displayName: r.requester.displayName } : null,
  };
}

export async function createCustomReport(museumId: string, userId: string, from: string, to: string) {
  return prisma.report.create({
    data: { museumId, requestedBy: userId, type: 'CUSTOM', rangeFrom: dateOnly(from), rangeTo: dateOnly(to), status: 'QUEUED' },
    select: { id: true, status: true },
  });
}

/**
 * Worker body for the report-generate queue (master doc 12.2): RUNNING, run the
 * aggregate queries, store the result, READY (or FAILED with the message), emit.
 */
export async function runReport(reportId: string): Promise<Overview | null> {
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    select: { id: true, museumId: true, rangeFrom: true, rangeTo: true, requestedBy: true, type: true, status: true },
  });
  if (!report) {
    logger.warn({ reportId }, 'Report job for a report that no longer exists');
    return null;
  }
  const from = toIsoDate(report.rangeFrom);
  const to = toIsoDate(report.rangeTo);
  await prisma.report.update({ where: { id: reportId }, data: { status: 'RUNNING', error: null } });
  try {
    const result = await buildOverview({ museumId: report.museumId, from, to });
    await prisma.report.update({
      where: { id: reportId },
      data: { status: 'READY', result: result as unknown as Prisma.InputJsonValue, finishedAt: new Date() },
    });
    emitReportEvent('report:ready', { reportId, museumId: report.museumId, from, to });
    if (report.requestedBy) {
      notifyUser(report.requestedBy, {
        kind: 'REPORT_READY',
        title: 'Report ready',
        message: `Your engagement report for ${from} to ${to} is ready.`,
        link: `/staff/${report.museumId}/reports?report=${reportId}`,
      });
    }
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 500) : 'Report generation failed';
    await prisma.report.update({
      where: { id: reportId },
      data: { status: 'FAILED', error: message, finishedAt: new Date() },
    });
    emitReportEvent('report:failed', { reportId, museumId: report.museumId, from, to });
    if (report.requestedBy) {
      notifyUser(report.requestedBy, {
        kind: 'REPORT_FAILED',
        title: 'Report failed',
        message: `The report for ${from} to ${to} could not be generated. It will be retried.`,
        link: `/staff/${report.museumId}/reports?report=${reportId}`,
      });
    }
    throw err;
  }
}

/**
 * Daily job (cron 07:00 Africa/Cairo): yesterday's report for every active museum.
 * Idempotent: a museum whose report for that day is already done is skipped. One museum
 * failing doesn't stop the others; the job then fails so pg-boss retries it, and the retry
 * runs the failed museums' reports again.
 */
export async function runDailyReports(day: string = addDays(cairoDate(), -1)) {
  const museums = await prisma.museum.findMany({ where: { isActive: true }, select: { id: true } });
  let created = 0;
  const failed: string[] = [];
  for (const m of museums) {
    const existing = await prisma.report.findFirst({
      where: { museumId: m.id, type: 'DAILY', rangeFrom: dateOnly(day) },
      select: { id: true, status: true },
    });
    if (existing && existing.status !== 'FAILED') continue;
    const id =
      existing?.id ??
      (
        await prisma.report.create({
          data: { museumId: m.id, type: 'DAILY', rangeFrom: dateOnly(day), rangeTo: dateOnly(day), status: 'QUEUED' },
          select: { id: true },
        })
      ).id;
    try {
      await runReport(id);
      created++;
    } catch {
      failed.push(m.id);
    }
  }
  if (failed.length) throw new Error(`Daily reports failed for ${failed.length} museum(s): ${failed.join(', ')}`);
  return { day, created };
}
