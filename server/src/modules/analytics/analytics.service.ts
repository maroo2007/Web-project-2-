import { Prisma } from '@prisma/client';
import { TZ, addDays, cairoDayStart } from '../../lib/dates';
import { prisma } from '../../lib/prisma';

// Dashboard and report metrics (master doc 7 page 9 and 11.8). All queries are
// grouped aggregates written with Prisma.sql tagged templates (parameterized).

export interface OverviewParams {
  museumId: string;
  from: string; // YYYY-MM-DD, Cairo calendar day, inclusive
  to: string; // YYYY-MM-DD, inclusive
  questId?: string;
}

export interface Overview {
  cards: {
    riddleOpens: number;
    correctAnswers: number;
    activeVisitors: number;
    trailsCompleted: number;
    completionRate: number;
  };
  opensAndSolvesPerDay: { date: string; opens: number; solves: number }[];
  topArtifacts: { artifactId: string; name: string; opens: number }[];
  stuckSteps: {
    stepId: string;
    position: number;
    questTitle: string;
    artifactName: string;
    wrong: number;
    hintRate: number;
    dropOff: number;
  }[];
  funnel: { started: number; halfway: number; completed: number };
}

const round = (n: number, digits = 4) => Math.round(n * 10 ** digits) / 10 ** digits;

export async function buildOverview({ museumId, from, to, questId }: OverviewParams): Promise<Overview> {
  const start = cairoDayStart(from);
  const end = cairoDayStart(addDays(to, 1));
  const questFilter = questId ? Prisma.sql`AND s.quest_id = ${questId}` : Prisma.empty;
  const eventsInRange = Prisma.sql`
    e.museum_id = ${museumId} AND e.created_at >= ${start} AND e.created_at < ${end} ${questFilter}`;

  const [cardsRows, perDay, topArtifacts, stuck, funnelRows] = await Promise.all([
    prisma.$queryRaw<{ opens: number; solves: number; completed: number; active: number }[]>`
      SELECT COUNT(*) FILTER (WHERE e.type = 'RIDDLE_OPENED')::int   AS opens,
             COUNT(*) FILTER (WHERE e.type = 'STEP_SOLVED')::int     AS solves,
             COUNT(*) FILTER (WHERE e.type = 'QUEST_COMPLETED')::int AS completed,
             COUNT(DISTINCT e.user_id)::int                          AS active
      FROM activity_events e
      LEFT JOIN quest_steps s ON s.id = e.step_id
      WHERE ${eventsInRange}`,

    prisma.$queryRaw<{ date: string; opens: number; solves: number }[]>`
      WITH daily AS (
        SELECT ((e.created_at AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date AS day,
               COUNT(*) FILTER (WHERE e.type = 'RIDDLE_OPENED')::int AS opens,
               COUNT(*) FILTER (WHERE e.type = 'STEP_SOLVED')::int   AS solves
        FROM activity_events e
        LEFT JOIN quest_steps s ON s.id = e.step_id
        WHERE ${eventsInRange}
        GROUP BY 1
      )
      SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
             COALESCE(daily.opens, 0)::int AS opens,
             COALESCE(daily.solves, 0)::int AS solves
      FROM (SELECT generate_series(${from}::date, ${to}::date, interval '1 day')::date AS day) d
      LEFT JOIN daily ON daily.day = d.day
      ORDER BY d.day`,

    prisma.$queryRaw<{ artifact_id: string; name: string; opens: number }[]>`
      SELECT a.id AS artifact_id, a.name, COUNT(*)::int AS opens
      FROM activity_events e
      JOIN quest_steps s ON s.id = e.step_id
      JOIN artifacts a ON a.id = s.artifact_id
      WHERE e.type = 'RIDDLE_OPENED' AND ${eventsInRange}
      GROUP BY a.id, a.name
      ORDER BY opens DESC, a.name ASC
      LIMIT 10`,

    prisma.$queryRaw<
      {
        step_id: string;
        position: number;
        quest_title: string;
        artifact_name: string;
        wrong: number;
        hint_rate: number;
        drop_off: number;
      }[]
    >`
      WITH ev AS (
        SELECT e.step_id, e.user_id, e.type
        FROM activity_events e
        JOIN quest_steps s ON s.id = e.step_id
        WHERE ${eventsInRange}
      ),
      per_step AS (
        SELECT step_id,
               COUNT(*) FILTER (WHERE type = 'ANSWER_WRONG')::int                AS wrong,
               COUNT(DISTINCT user_id) FILTER (WHERE type = 'RIDDLE_OPENED')::int AS openers,
               COUNT(DISTINCT user_id) FILTER (WHERE type = 'HINT_USED')::int     AS hinters
        FROM ev
        GROUP BY step_id
      ),
      dropoffs AS (
        SELECT o.step_id, COUNT(DISTINCT o.user_id)::int AS drop_off
        FROM ev o
        WHERE o.type = 'RIDDLE_OPENED'
          AND NOT EXISTS (
            SELECT 1 FROM step_completions sc
            JOIN quest_progress qp ON qp.id = sc.progress_id
            WHERE sc.step_id = o.step_id AND qp.user_id = o.user_id
          )
        GROUP BY o.step_id
      )
      SELECT p.step_id, s.position, q.title AS quest_title, a.name AS artifact_name, p.wrong,
             CASE WHEN p.openers > 0 THEN LEAST(1.0, p.hinters::float / p.openers) ELSE 0 END AS hint_rate,
             COALESCE(d.drop_off, 0)::int AS drop_off
      FROM per_step p
      JOIN quest_steps s ON s.id = p.step_id
      JOIN quests q ON q.id = s.quest_id
      JOIN artifacts a ON a.id = s.artifact_id
      LEFT JOIN dropoffs d ON d.step_id = p.step_id
      WHERE p.wrong > 0 OR COALESCE(d.drop_off, 0) > 0 OR p.hinters > 0
      ORDER BY (p.wrong + 3 * COALESCE(d.drop_off, 0)) DESC, q.title ASC, s.position ASC
      LIMIT 10`,

    prisma.$queryRaw<{ started: number; halfway: number; completed: number }[]>`
      SELECT COUNT(*)::int AS started,
             COUNT(*) FILTER (WHERE x.total > 0 AND x.solved * 2 >= x.total)::int AS halfway,
             COUNT(*) FILTER (WHERE x.status = 'COMPLETED')::int AS completed
      FROM (
        SELECT qp.status,
               (SELECT COUNT(*) FROM step_completions sc WHERE sc.progress_id = qp.id) AS solved,
               (SELECT COUNT(*) FROM quest_steps st WHERE st.quest_id = qp.quest_id) AS total
        FROM quest_progress qp
        JOIN quests q ON q.id = qp.quest_id
        WHERE q.museum_id = ${museumId}
          AND qp.started_at >= ${start} AND qp.started_at < ${end}
          ${questId ? Prisma.sql`AND qp.quest_id = ${questId}` : Prisma.empty}
      ) x`,
  ]);

  const c = cardsRows[0] ?? { opens: 0, solves: 0, completed: 0, active: 0 };
  const funnel = funnelRows[0] ?? { started: 0, halfway: 0, completed: 0 };
  return {
    cards: {
      riddleOpens: c.opens,
      correctAnswers: c.solves,
      activeVisitors: c.active,
      trailsCompleted: c.completed,
      completionRate: funnel.started > 0 ? round(funnel.completed / funnel.started) : 0,
    },
    opensAndSolvesPerDay: perDay,
    topArtifacts: topArtifacts.map((r) => ({ artifactId: r.artifact_id, name: r.name, opens: r.opens })),
    stuckSteps: stuck.map((r) => ({
      stepId: r.step_id,
      position: r.position,
      questTitle: r.quest_title,
      artifactName: r.artifact_name,
      wrong: r.wrong,
      hintRate: round(Number(r.hint_rate)),
      dropOff: r.drop_off,
    })),
    funnel,
  };
}

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  // Quote when needed and neutralise spreadsheet formulas (CSV injection).
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function csvRows(rows: unknown[][]): string {
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}

export function overviewToCsv(meta: { museumName: string; from: string; to: string; type: string }, o: Overview) {
  const sections = [
    csvRows([
      ['MuseQuest engagement report'],
      ['Museum', meta.museumName],
      ['Type', meta.type],
      ['From', meta.from],
      ['To', meta.to],
    ]),
    csvRows([
      ['Metric', 'Value'],
      ['Riddle opens', o.cards.riddleOpens],
      ['Correct answers', o.cards.correctAnswers],
      ['Active visitors', o.cards.activeVisitors],
      ['Trails completed', o.cards.trailsCompleted],
      ['Completion rate', o.cards.completionRate],
    ]),
    csvRows([['Date', 'Riddle opens', 'Steps solved'], ...o.opensAndSolvesPerDay.map((d) => [d.date, d.opens, d.solves])]),
    csvRows([['Most opened artifacts', 'Opens'], ...o.topArtifacts.map((a) => [a.name, a.opens])]),
    csvRows([
      ['Hardest steps: trail', 'Step', 'Artifact', 'Wrong answers', 'Hint rate', 'Drop-off'],
      ...o.stuckSteps.map((s) => [s.questTitle, s.position, s.artifactName, s.wrong, s.hintRate, s.dropOff]),
    ]),
    csvRows([
      ['Funnel', 'Visitors'],
      ['Started', o.funnel.started],
      ['Halfway', o.funnel.halfway],
      ['Completed', o.funnel.completed],
    ]),
  ];
  return `${sections.join('\r\n\r\n')}\r\n`;
}
