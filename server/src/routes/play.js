import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { asyncHandler, badRequest, forbidden, notFound } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { answerLimiter } from '../middleware/rateLimit.js';
import { idParam, validate } from '../middleware/validate.js';
import { broadcast } from '../services/realtime.js';
import { notifyMuseumStaff } from '../services/notifications.js';

// The visitor game. Answers never leave the server: the browser receives
// prompts and shuffled options, and every check and score happens here.
export const router = Router();
router.use(requireAuth);

export const NO_HINT_BONUS = 25;
export const QR_BONUS = 25;
export const QUEST_BONUS = 150;

const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Status of every step in a quest for one visitor: done, open (prerequisites met) or locked.
async function questSteps(userId, questId) {
  return db.many(
    `SELECT c.id, c.position, c.title, c.kind, c.points, a.code AS artifact_code, a.name AS artifact_name, a.gallery,
       p.completed_at IS NOT NULL AS done, p.challenge_id IS NOT NULL AS scanned,
       NOT EXISTS (
         SELECT 1 FROM challenge_prerequisites pr
         LEFT JOIN progress pp ON pp.challenge_id = pr.requires_challenge_id AND pp.user_id = $1
         WHERE pr.challenge_id = c.id AND pp.completed_at IS NULL
       ) AS unlocked
     FROM challenges c JOIN artifacts a ON a.id = c.artifact_id
     LEFT JOIN progress p ON p.challenge_id = c.id AND p.user_id = $1
     WHERE c.quest_id = $2 ORDER BY c.position`,
    [userId, questId],
  );
}

const stepStatus = (s) => (s.done ? 'done' : s.unlocked ? 'open' : 'locked');

router.get(
  '/quests/:id',
  validate({ params: idParam() }),
  asyncHandler(async (req, res) => {
    const quest = await db.one(
      `SELECT q.id, q.title, q.summary, q.difficulty, m.name AS museum_name, m.slug AS museum_slug, m.id AS museum_id
       FROM quests q JOIN museums m ON m.id = q.museum_id WHERE q.id = $1 AND q.is_published AND m.is_active`,
      [req.valid.params.id],
    );
    if (!quest) throw notFound('Quest');
    const steps = await questSteps(req.user.id, quest.id);
    res.json({
      quest: {
        id: quest.id,
        title: quest.title,
        summary: quest.summary,
        difficulty: quest.difficulty,
        museum: { id: quest.museum_id, name: quest.museum_name, slug: quest.museum_slug },
      },
      steps: steps.map((s) => {
        const status = stepStatus(s);
        // Locked steps reveal only their position, so the trail keeps its secrets.
        return status === 'locked'
          ? { id: s.id, position: s.position, status }
          : { id: s.id, position: s.position, status, title: s.title, points: s.points, artifact: { code: s.artifact_code, name: s.artifact_name, gallery: s.gallery } };
      }),
      completed: steps.length > 0 && steps.every((s) => s.done),
      earned: (
        await db.one(
          `SELECT COALESCE(SUM(p.points_awarded), 0)::int AS pts FROM progress p JOIN challenges c ON c.id = p.challenge_id
           WHERE p.user_id = $1 AND c.quest_id = $2`,
          [req.user.id, quest.id],
        )
      ).pts,
    });
  }),
);

router.post(
  '/scan',
  validate({ body: { code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,20}$/, 'That is not a MuseQuest code.'), source: z.enum(['qr', 'code']) } }),
  asyncHandler(async (req, res) => {
    const { code, source } = req.valid.body;
    const artifact = await db.one(
      `SELECT a.*, m.name AS museum_name FROM artifacts a JOIN museums m ON m.id = a.museum_id WHERE a.code = $1 AND m.is_active`,
      [code],
    );
    if (!artifact) throw notFound('Artifact');
    await db.query('INSERT INTO scan_events (user_id, artifact_id, museum_id, source) VALUES ($1, $2, $3, $4)', [
      req.user.id,
      artifact.id,
      artifact.museum_id,
      source,
    ]);

    const challenges = await db.many(
      `SELECT c.id, c.quest_id, q.title AS quest_title FROM challenges c JOIN quests q ON q.id = c.quest_id
       WHERE c.artifact_id = $1 AND q.is_published ORDER BY q.id, c.position`,
      [artifact.id],
    );
    const items = [];
    for (const c of challenges) {
      const step = (await questSteps(req.user.id, c.quest_id)).find((s) => s.id === c.id);
      const status = stepStatus(step);
      if (status === 'open') {
        // Opening a step records how it was reached; a real QR scan earns a bonus later.
        await db.query(
          `INSERT INTO progress (user_id, challenge_id, scanned_via) VALUES ($1, $2, $3)
           ON CONFLICT (user_id, challenge_id) DO UPDATE SET scanned_via =
             CASE WHEN progress.scanned_via = 'qr' THEN 'qr' ELSE EXCLUDED.scanned_via END`,
          [req.user.id, c.id, source],
        );
      }
      items.push({ id: c.id, questId: c.quest_id, questTitle: c.quest_title, status });
    }
    await broadcast(`museum:${artifact.museum_id}`, 'scan', { museumId: artifact.museum_id });
    res.json({
      artifact: {
        code: artifact.code,
        name: artifact.name,
        era: artifact.era,
        gallery: artifact.gallery,
        description: artifact.description,
        imageUrl: artifact.image_url,
        museumName: artifact.museum_name,
      },
      challenges: items,
    });
  }),
);

async function loadPlayable(userId, challengeId) {
  const c = await db.one(
    `SELECT c.*, q.museum_id, q.title AS quest_title, a.name AS artifact_name
     FROM challenges c JOIN quests q ON q.id = c.quest_id JOIN artifacts a ON a.id = c.artifact_id
     WHERE c.id = $1 AND q.is_published`,
    [challengeId],
  );
  if (!c) throw notFound('Challenge');
  const step = (await questSteps(userId, c.quest_id)).find((s) => s.id === c.id);
  if (!step.unlocked) throw forbidden('Finish the earlier steps of this quest first.');
  if (!step.scanned) throw forbidden('Find this artifact in the museum and scan its code to open the challenge.');
  const progress = await db.one('SELECT * FROM progress WHERE user_id = $1 AND challenge_id = $2', [userId, c.id]);
  return { c, progress };
}

router.get(
  '/challenges/:id',
  validate({ params: idParam() }),
  asyncHandler(async (req, res) => {
    const { c, progress } = await loadPlayable(req.user.id, req.valid.params.id);
    const options =
      c.kind === 'text'
        ? []
        : shuffle(await db.many('SELECT id, answer_text AS text FROM challenge_answers WHERE challenge_id = $1', [c.id]));
    res.json({
      challenge: {
        id: c.id,
        questId: c.quest_id,
        questTitle: c.quest_title,
        artifactName: c.artifact_name,
        title: c.title,
        prompt: c.prompt,
        kind: c.kind,
        points: c.points,
        options,
        attempts: progress.attempts,
        hintsUsed: progress.hints_used,
        hint: progress.hints_used > 0 ? c.hint : null,
        hasHint: Boolean(c.hint),
        completed: Boolean(progress.completed_at),
      },
    });
  }),
);

router.post(
  '/challenges/:id/hint',
  validate({ params: idParam() }),
  asyncHandler(async (req, res) => {
    const { c, progress } = await loadPlayable(req.user.id, req.valid.params.id);
    if (!c.hint) throw badRequest('This challenge has no hint.');
    if (!progress.completed_at) {
      await db.query('UPDATE progress SET hints_used = hints_used + 1 WHERE user_id = $1 AND challenge_id = $2', [req.user.id, c.id]);
    }
    res.json({ hint: c.hint, bonusLost: NO_HINT_BONUS });
  }),
);

export async function isCorrect(challenge, answer) {
  if (challenge.kind === 'choice') {
    const id = Number(answer);
    if (!Number.isInteger(id)) return false;
    return Boolean(await db.one('SELECT 1 FROM challenge_answers WHERE id = $1 AND challenge_id = $2 AND is_correct', [id, challenge.id]));
  }
  if (challenge.kind === 'text') {
    if (typeof answer !== 'string') return false;
    const normalized = answer.trim().toLowerCase().replace(/\s+/g, ' ');
    return Boolean(await db.one('SELECT 1 FROM challenge_answers WHERE challenge_id = $1 AND is_correct AND answer_text = $2', [challenge.id, normalized]));
  }
  if (!Array.isArray(answer)) return false;
  const expected = (await db.many('SELECT id FROM challenge_answers WHERE challenge_id = $1 ORDER BY sort_order', [challenge.id])).map((r) => r.id);
  return answer.length === expected.length && answer.every((id, i) => Number(id) === expected[i]);
}

async function awardBadge(userId, code, questId = null) {
  const { rowCount } = await db.query(
    `INSERT INTO user_badges (user_id, badge_id, quest_id) SELECT $1, id, $3 FROM badges WHERE code = $2 ON CONFLICT DO NOTHING`,
    [userId, code, questId],
  );
  return rowCount > 0 ? code : null;
}

router.post(
  '/challenges/:id/answer',
  answerLimiter(),
  validate({
    params: idParam(),
    body: { answer: z.union([z.string().max(160), z.number().int(), z.array(z.number().int()).max(8)]) },
  }),
  asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const { c, progress } = await loadPlayable(userId, req.valid.params.id);
    if (progress.completed_at) return res.json({ correct: true, alreadySolved: true, pointsGained: 0 });

    await db.query('UPDATE progress SET attempts = attempts + 1 WHERE user_id = $1 AND challenge_id = $2', [userId, c.id]);
    if (!(await isCorrect(c, req.valid.body.answer))) {
      return res.json({ correct: false, message: 'Not this time. Look at the artifact again and try once more.' });
    }

    const breakdown = { base: c.points, noHint: progress.hints_used === 0 ? NO_HINT_BONUS : 0, qr: progress.scanned_via === 'qr' ? QR_BONUS : 0, quest: 0 };
    const badges = [];
    const firstSolve = await db.one('SELECT 1 FROM progress WHERE user_id = $1 AND completed_at IS NOT NULL LIMIT 1', [userId]);
    await db.query(
      'UPDATE progress SET completed_at = now(), points_awarded = $3 WHERE user_id = $1 AND challenge_id = $2',
      [userId, c.id, breakdown.base + breakdown.noHint + breakdown.qr],
    );
    if (!firstSolve) badges.push(await awardBadge(userId, 'first_discovery'));
    if (breakdown.qr) badges.push(await awardBadge(userId, 'sharp_eye'));

    const quest = await db.one('SELECT difficulty FROM quests WHERE id = $1', [c.quest_id]);
    if (quest.difficulty === 'hard' && breakdown.noHint) badges.push(await awardBadge(userId, 'unaided'));

    const steps = await questSteps(userId, c.quest_id);
    const questComplete = steps.every((s) => s.done);
    if (questComplete) {
      breakdown.quest = QUEST_BONUS;
      await db.query('UPDATE progress SET points_awarded = points_awarded + $3 WHERE user_id = $1 AND challenge_id = $2', [userId, c.id, QUEST_BONUS]);
      badges.push(await awardBadge(userId, 'trail_complete', c.quest_id));
      await notifyMuseumStaff(c.museum_id, {
        type: 'quest_completed',
        title: `${req.user.name} finished “${c.quest_title}”`,
        link: '/dashboard',
      });
    }
    await broadcast('leaderboard', 'score', {});
    await broadcast(`museum:${c.museum_id}`, questComplete ? 'quest_completed' : 'challenge_solved', { museumId: c.museum_id });

    const next = steps.find((s) => !s.done && s.unlocked);
    res.json({
      correct: true,
      pointsGained: breakdown.base + breakdown.noHint + breakdown.qr + breakdown.quest,
      breakdown,
      badges: badges.filter(Boolean),
      questComplete,
      next: next ? { title: next.title, artifactName: next.artifact_name, gallery: next.gallery } : null,
    });
  }),
);

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const totals = await db.one(
      `SELECT COALESCE(SUM(points_awarded), 0)::int AS points, COUNT(completed_at)::int AS solved
       FROM progress WHERE user_id = $1`,
      [userId],
    );
    const rank = await db.one(
      `SELECT COUNT(*)::int + 1 AS rank FROM (
         SELECT user_id FROM progress GROUP BY user_id HAVING SUM(points_awarded) > $1) better`,
      [totals.points],
    );
    const badges = await db.many(
      `SELECT b.code, b.title, b.description, ub.earned_at FROM user_badges ub JOIN badges b ON b.id = ub.badge_id
       WHERE ub.user_id = $1 ORDER BY ub.earned_at`,
      [userId],
    );
    const quests = await db.many(
      `SELECT q.id, q.title, m.name AS museum_name, COUNT(c.id)::int AS steps, COUNT(p.completed_at)::int AS done
       FROM quests q JOIN museums m ON m.id = q.museum_id JOIN challenges c ON c.quest_id = q.id
       LEFT JOIN progress p ON p.challenge_id = c.id AND p.user_id = $1
       WHERE q.is_published AND EXISTS (SELECT 1 FROM progress x JOIN challenges y ON y.id = x.challenge_id WHERE x.user_id = $1 AND y.quest_id = q.id)
       GROUP BY q.id, m.name ORDER BY q.id`,
      [userId],
    );
    res.json({
      points: totals.points,
      solved: totals.solved,
      rank: rank.rank,
      badges: badges.map((b) => ({ code: b.code, title: b.title, description: b.description, earnedAt: b.earned_at })),
      quests: quests.map((q) => ({ id: q.id, title: q.title, museumName: q.museum_name, steps: q.steps, done: q.done })),
    });
  }),
);
