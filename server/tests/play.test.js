import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '../src/db.js';
import { NO_HINT_BONUS, QR_BONUS, QUEST_BONUS } from '../src/routes/play.js';
import { loginAs, setup } from './helpers.js';

let app;
let visitor;
let quest; // "Light over the Harbour": 3 steps, PMM-001 -> PMM-002 -> PMM-003
beforeAll(async () => {
  ({ app } = await setup());
  visitor = await loginAs(app, 'visitor');
  quest = await db.one(`SELECT id FROM quests WHERE title = 'Light over the Harbour'`);
});

const stepId = async (pos) => (await db.one('SELECT id FROM challenges WHERE quest_id = $1 AND position = $2', [quest.id, pos])).id;
const correctOption = async (id) => (await db.one('SELECT id FROM challenge_answers WHERE challenge_id = $1 AND is_correct', [id])).id;

describe('visitor game flow', () => {
  it('returns 404 for an unknown artifact code', async () => {
    const res = await visitor.post('/api/v1/play/scan').send({ code: 'NOPE-999', source: 'qr' });
    expect(res.status).toBe(404);
  });

  it('hides locked steps and refuses to open a step before its prerequisite', async () => {
    const view = await visitor.get(`/api/v1/play/quests/${quest.id}`);
    expect(view.body.steps.map((s) => s.status)).toEqual(['open', 'locked', 'locked']);
    expect(view.body.steps[1].title).toBeUndefined();

    await visitor.post('/api/v1/play/scan').send({ code: 'PMM-002', source: 'qr' });
    const early = await visitor.get(`/api/v1/play/challenges/${await stepId(2)}`);
    expect(early.status).toBe(403);
  });

  it('never sends correct answers to the browser', async () => {
    const scan = await visitor.post('/api/v1/play/scan').send({ code: 'PMM-001', source: 'qr' });
    expect(scan.status).toBe(200);
    expect(scan.body.challenges[0].status).toBe('open');
    const res = await visitor.get(`/api/v1/play/challenges/${await stepId(1)}`);
    expect(res.status).toBe(200);
    expect(res.body.challenge.options).toHaveLength(3);
    expect(JSON.stringify(res.body)).not.toMatch(/is_?correct/i);
  });

  it('counts a wrong answer as an attempt without awarding points', async () => {
    const id = await stepId(1);
    const wrong = await db.one('SELECT id FROM challenge_answers WHERE challenge_id = $1 AND NOT is_correct LIMIT 1', [id]);
    const res = await visitor.post(`/api/v1/play/challenges/${id}/answer`).send({ answer: wrong.id });
    expect(res.body.correct).toBe(false);
    const p = await db.one('SELECT attempts, points_awarded FROM progress WHERE challenge_id = $1', [id]);
    expect(p).toEqual({ attempts: 1, points_awarded: 0 });
  });

  it('awards base points plus the no-hint and QR bonuses for a correct answer', async () => {
    const id = await stepId(1);
    const res = await visitor.post(`/api/v1/play/challenges/${id}/answer`).send({ answer: await correctOption(id) });
    expect(res.body).toMatchObject({ correct: true, pointsGained: 80 + NO_HINT_BONUS + QR_BONUS });
    expect(res.body.badges).toEqual(expect.arrayContaining(['first_discovery', 'sharp_eye']));
  });

  it('removes the no-hint bonus once a hint is used, and accepts text answers case-insensitively', async () => {
    await visitor.post('/api/v1/play/scan').send({ code: 'PMM-002', source: 'code' });
    const id = await stepId(2);
    const hint = await visitor.post(`/api/v1/play/challenges/${id}/hint`);
    expect(hint.body.hint).toMatch(/named after him/);
    const res = await visitor.post(`/api/v1/play/challenges/${id}/answer`).send({ answer: '  ALEXANDER ' });
    // Opened by typing the code (no QR bonus) and a hint was used (no no-hint bonus).
    expect(res.body).toMatchObject({ correct: true, pointsGained: 80 });
  });

  it('completes the quest with a bonus, a badge and a staff notification', async () => {
    await visitor.post('/api/v1/play/scan').send({ code: 'PMM-003', source: 'code' });
    const id = await stepId(3);
    const res = await visitor.post(`/api/v1/play/challenges/${id}/answer`).send({ answer: await correctOption(id) });
    expect(res.body).toMatchObject({ correct: true, questComplete: true, pointsGained: 100 + NO_HINT_BONUS + QUEST_BONUS });
    expect(res.body.badges).toContain('trail_complete');
    const note = await db.one(`SELECT COUNT(*)::int AS n FROM notifications WHERE type = 'quest_completed'`);
    expect(note.n).toBe(1);

    const me = await visitor.get('/api/v1/play/me');
    expect(me.body.points).toBe(80 + NO_HINT_BONUS + QR_BONUS + 80 + 100 + NO_HINT_BONUS + QUEST_BONUS);
    expect(me.body.quests[0]).toMatchObject({ steps: 3, done: 3 });
  });

  it('checks ordering puzzles against the stored order', async () => {
    const order = await db.one(`SELECT c.id FROM challenges c WHERE c.kind = 'order' AND c.title = 'Three scripts'`);
    const expected = (await db.many('SELECT id FROM challenge_answers WHERE challenge_id = $1 ORDER BY sort_order', [order.id])).map((r) => r.id);
    const { isCorrect } = await import('../src/routes/play.js');
    expect(await isCorrect({ id: order.id, kind: 'order' }, expected)).toBe(true);
    expect(await isCorrect({ id: order.id, kind: 'order' }, [...expected].reverse())).toBe(false);
  });
});
