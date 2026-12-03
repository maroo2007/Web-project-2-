import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  displayName: string;
  points: number;
}

/**
 * Points are the sum of step_completions.points_awarded (master doc 5). Museum
 * scope counts only that museum's quests. Ties go to whoever reached the score
 * first (earliest last completion). Only active visitors are ranked.
 */
function scoresCte(museumId?: string) {
  const museumFilter = museumId ? Prisma.sql`AND q.museum_id = ${museumId}` : Prisma.empty;
  return Prisma.sql`
    WITH scores AS (
      SELECT u.id AS user_id,
             u.display_name,
             SUM(sc.points_awarded)::int AS points,
             MAX(sc.completed_at) AS reached_at
      FROM step_completions sc
      JOIN quest_progress qp ON qp.id = sc.progress_id
      JOIN quests q ON q.id = qp.quest_id
      JOIN users u ON u.id = qp.user_id
      WHERE u.role = 'VISITOR' AND u.is_active = true ${museumFilter}
      GROUP BY u.id, u.display_name
    ),
    ranked AS (
      SELECT user_id, display_name, points,
             ROW_NUMBER() OVER (ORDER BY points DESC, reached_at ASC, user_id ASC)::int AS rank
      FROM scores
    )`;
}

export async function getLeaderboard(limit: number, museumId?: string): Promise<LeaderboardEntry[]> {
  const rows = await prisma.$queryRaw<{ rank: number; user_id: string; display_name: string; points: number }[]>`
    ${scoresCte(museumId)}
    SELECT rank, user_id, display_name, points FROM ranked ORDER BY rank LIMIT ${limit}`;
  return rows.map((r) => ({ rank: r.rank, userId: r.user_id, displayName: r.display_name, points: r.points }));
}

/** Global rank and total points of one visitor; rank is null with no points yet. */
export async function getUserStanding(userId: string): Promise<{ rank: number | null; points: number }> {
  const rows = await prisma.$queryRaw<{ rank: number; points: number }[]>`
    ${scoresCte()}
    SELECT rank, points FROM ranked WHERE user_id = ${userId}`;
  if (!rows.length) return { rank: null, points: 0 };
  return { rank: rows[0].rank, points: rows[0].points };
}

export async function getTotalPoints(userId: string): Promise<number> {
  const agg = await prisma.stepCompletion.aggregate({
    where: { progress: { userId } },
    _sum: { pointsAwarded: true },
  });
  return agg._sum.pointsAwarded ?? 0;
}
