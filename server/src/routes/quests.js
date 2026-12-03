import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { asyncHandler, badRequest, notFound } from '../lib/errors.js';
import { assertMuseumAccess, authorize, museumAccess, ROLES } from '../middleware/auth.js';
import { idParam, validate } from '../middleware/validate.js';
import { patchOf } from '../lib/schema.js';

// Quest and challenge authoring for curators (and super admins).
export const router = Router();
const staff = authorize(ROLES.CURATOR, ROLES.SUPER_ADMIN);

const questBody = {
  title: z.string().trim().min(2).max(100),
  summary: z.string().trim().max(500).default(''),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  isPublished: z.boolean().default(false),
};

const answer = z.object({ text: z.string().trim().min(1).max(160), isCorrect: z.boolean().default(false) });
const challengeBody = z
  .object({
    artifactId: z.coerce.number().int().positive(),
    position: z.coerce.number().int().positive(),
    title: z.string().trim().min(2).max(100),
    prompt: z.string().trim().min(5).max(500),
    kind: z.enum(['choice', 'text', 'order']),
    hint: z.string().trim().max(255).default(''),
    points: z.coerce.number().int().min(10).max(1000).default(100),
    answers: z.array(answer).min(1).max(8),
    requires: z.array(z.coerce.number().int().positive()).max(10).default([]),
  })
  .superRefine((c, ctx) => {
    if (c.kind === 'choice' && (c.answers.length < 2 || c.answers.filter((a) => a.isCorrect).length !== 1)) {
      ctx.addIssue({ code: 'custom', path: ['answers'], message: 'A choice needs 2+ options and exactly one correct option.' });
    }
    if (c.kind === 'order' && c.answers.length < 3) {
      ctx.addIssue({ code: 'custom', path: ['answers'], message: 'An ordering puzzle needs at least 3 items, listed in the correct order.' });
    }
  });

const toQuest = (q) => ({
  id: q.id,
  museumId: q.museum_id,
  title: q.title,
  summary: q.summary,
  difficulty: q.difficulty,
  isPublished: q.is_published,
  steps: q.steps ?? undefined,
  completions: q.completions ?? undefined,
});

async function loadQuestOwned(user, id) {
  const q = await db.one('SELECT * FROM quests WHERE id = $1', [id]);
  if (!q) throw notFound('Quest');
  await assertMuseumAccess(user, q.museum_id);
  return q;
}

router.get(
  '/museums/:museumId/quests',
  staff,
  validate({ params: idParam('museumId') }),
  museumAccess(),
  asyncHandler(async (req, res) => {
    const rows = await db.many(
      `SELECT q.*, (SELECT COUNT(*)::int FROM challenges c WHERE c.quest_id = q.id) AS steps
       FROM quests q WHERE q.museum_id = $1 ORDER BY q.id`,
      [req.valid.params.museumId],
    );
    res.json({ data: rows.map(toQuest) });
  }),
);

router.post(
  '/museums/:museumId/quests',
  staff,
  validate({ params: idParam('museumId'), body: questBody }),
  museumAccess(),
  asyncHandler(async (req, res) => {
    const b = req.valid.body;
    const q = await db.one(
      'INSERT INTO quests (museum_id, title, summary, difficulty, is_published) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [req.valid.params.museumId, b.title, b.summary, b.difficulty, b.isPublished],
    );
    res.status(201).json({ quest: toQuest(q) });
  }),
);

router.patch(
  '/quests/:id',
  staff,
  validate({ params: idParam(), body: patchOf(questBody) }),
  asyncHandler(async (req, res) => {
    await loadQuestOwned(req.user, req.valid.params.id);
    const b = req.valid.body;
    const cols = { title: b.title, summary: b.summary, difficulty: b.difficulty, is_published: b.isPublished };
    const sets = [];
    const params = [req.valid.params.id];
    for (const [col, v] of Object.entries(cols)) {
      if (v === undefined) continue;
      params.push(v);
      sets.push(`${col} = $${params.length}`);
    }
    if (!sets.length) throw badRequest('Nothing to update.');
    const q = await db.one(`UPDATE quests SET ${sets.join(', ')} WHERE id = $1 RETURNING *`, params);
    res.json({ quest: toQuest(q) });
  }),
);

router.delete(
  '/quests/:id',
  staff,
  validate({ params: idParam() }),
  asyncHandler(async (req, res) => {
    await loadQuestOwned(req.user, req.valid.params.id);
    await db.query('DELETE FROM quests WHERE id = $1', [req.valid.params.id]);
    res.status(204).end();
  }),
);

// Full authoring view of a quest, including answers (staff only).
router.get(
  '/quests/:id/challenges',
  staff,
  validate({ params: idParam() }),
  asyncHandler(async (req, res) => {
    const quest = await loadQuestOwned(req.user, req.valid.params.id);
    const rows = await db.many(
      `SELECT c.*, a.code AS artifact_code, a.name AS artifact_name,
         COALESCE((SELECT json_agg(json_build_object('id', x.id, 'text', x.answer_text, 'isCorrect', x.is_correct) ORDER BY x.sort_order NULLS LAST, x.id)
                   FROM challenge_answers x WHERE x.challenge_id = c.id), '[]') AS answers,
         COALESCE((SELECT array_agg(p.requires_challenge_id) FROM challenge_prerequisites p WHERE p.challenge_id = c.id), '{}') AS requires
       FROM challenges c JOIN artifacts a ON a.id = c.artifact_id WHERE c.quest_id = $1 ORDER BY c.position`,
      [quest.id],
    );
    res.json({
      quest: toQuest(quest),
      data: rows.map((c) => ({
        id: c.id,
        position: c.position,
        title: c.title,
        prompt: c.prompt,
        kind: c.kind,
        hint: c.hint,
        points: c.points,
        artifact: { id: c.artifact_id, code: c.artifact_code, name: c.artifact_name },
        answers: c.answers,
        requires: c.requires,
      })),
    });
  }),
);

async function writeChallenge(tx, challengeId, quest, b) {
  const art = await tx.query('SELECT museum_id FROM artifacts WHERE id = $1', [b.artifactId]);
  if (!art.rows[0] || art.rows[0].museum_id !== quest.museum_id) {
    throw badRequest('The artifact must belong to the same museum as the quest.');
  }
  await tx.query('DELETE FROM challenge_answers WHERE challenge_id = $1', [challengeId]);
  for (const [i, a] of b.answers.entries()) {
    await tx.query(
      'INSERT INTO challenge_answers (challenge_id, answer_text, is_correct, sort_order) VALUES ($1, $2, $3, $4)',
      [challengeId, b.kind === 'text' ? a.text.toLowerCase() : a.text, b.kind === 'order' ? true : a.isCorrect || b.kind === 'text', b.kind === 'order' ? i + 1 : null],
    );
  }
  await tx.query('DELETE FROM challenge_prerequisites WHERE challenge_id = $1', [challengeId]);
  for (const req of b.requires) {
    const same = await tx.query('SELECT 1 FROM challenges WHERE id = $1 AND quest_id = $2', [req, quest.id]);
    if (!same.rows[0]) throw badRequest('A required step must belong to the same quest.');
    await tx.query('INSERT INTO challenge_prerequisites (challenge_id, requires_challenge_id) VALUES ($1, $2)', [challengeId, req]);
  }
}

router.post(
  '/quests/:id/challenges',
  staff,
  validate({ params: idParam(), body: challengeBody }),
  asyncHandler(async (req, res) => {
    const quest = await loadQuestOwned(req.user, req.valid.params.id);
    const b = req.valid.body;
    const id = await db.tx(async (tx) => {
      const { rows } = await tx.query(
        `INSERT INTO challenges (quest_id, artifact_id, position, title, prompt, kind, hint, points)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [quest.id, b.artifactId, b.position, b.title, b.prompt, b.kind, b.hint, b.points],
      );
      await writeChallenge(tx, rows[0].id, quest, b);
      return rows[0].id;
    });
    res.status(201).json({ challenge: { id } });
  }),
);

router.put(
  '/challenges/:id',
  staff,
  validate({ params: idParam(), body: challengeBody }),
  asyncHandler(async (req, res) => {
    const existing = await db.one('SELECT quest_id FROM challenges WHERE id = $1', [req.valid.params.id]);
    if (!existing) throw notFound('Challenge');
    const quest = await loadQuestOwned(req.user, existing.quest_id);
    const b = req.valid.body;
    await db.tx(async (tx) => {
      await tx.query(
        `UPDATE challenges SET artifact_id = $2, position = $3, title = $4, prompt = $5, kind = $6, hint = $7, points = $8
         WHERE id = $1`,
        [req.valid.params.id, b.artifactId, b.position, b.title, b.prompt, b.kind, b.hint, b.points],
      );
      await writeChallenge(tx, req.valid.params.id, quest, b);
    });
    res.json({ challenge: { id: req.valid.params.id } });
  }),
);

router.delete(
  '/challenges/:id',
  staff,
  validate({ params: idParam() }),
  asyncHandler(async (req, res) => {
    const existing = await db.one('SELECT quest_id FROM challenges WHERE id = $1', [req.valid.params.id]);
    if (!existing) throw notFound('Challenge');
    await loadQuestOwned(req.user, existing.quest_id);
    await db.query('DELETE FROM challenges WHERE id = $1', [req.valid.params.id]);
    res.status(204).end();
  }),
);
