import request from 'supertest';
import { createUser, gameFixture, login, makeApp, prisma } from './helpers';

const { app } = makeApp();
afterAll(() => prisma.$disconnect());

async function startedVisitor() {
  const fx = await gameFixture();
  const visitor = await createUser('VISITOR');
  const token = await login(app, visitor.email);
  const auth = { Authorization: `Bearer ${token}` };
  const start = await request(app).post(`/api/v1/quests/${fx.quest.id}/start`).set(auth);
  expect(start.status).toBe(201);
  const base = `/api/v1/me/quests/${fx.quest.id}/steps`;
  const [s1, s2, s3] = fx.quest.steps;
  return { ...fx, visitor, auth, base, s1, s2, s3 };
}

describe('visitor gameplay', () => {
  it('starting twice is idempotent (201 then 200)', async () => {
    const { quest, auth, s1 } = await startedVisitor();
    const again = await request(app).post(`/api/v1/quests/${quest.id}/start`).set(auth);
    expect(again.status).toBe(200);
    expect(again.body.firstStepId).toBe(s1.id);
    expect(again.body.progress).toMatchObject({ questId: quest.id, status: 'IN_PROGRESS', points: 0 });
  });

  // Test 11
  it('opening a locked step returns 403 STEP_LOCKED and no riddle text', async () => {
    const { auth, base, s2, quest } = await startedVisitor();
    const res = await request(app).get(`${base}/${s2.id}`).set(auth);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('STEP_LOCKED');
    expect(JSON.stringify(res.body)).not.toContain('Riddle number');

    const trail = await request(app).get(`/api/v1/me/quests/${quest.id}`).set(auth);
    expect(trail.status).toBe(200);
    expect(trail.body.steps.map((s: { state: string }) => s.state)).toEqual(['OPEN', 'LOCKED', 'LOCKED']);
    expect(trail.body.steps[1]).toEqual({ id: s2.id, position: 2, state: 'LOCKED' });
  });

  // Test 12
  it('a wrong answer returns WRONG and logs ANSWER_WRONG', async () => {
    const { auth, base, s1, visitor } = await startedVisitor();
    const open = await request(app).get(`${base}/${s1.id}`).set(auth);
    expect(open.status).toBe(200);
    expect(open.body.step).toMatchObject({ id: s1.id, hint: null, hintUsed: false, solved: false });
    expect(JSON.stringify(open.body)).not.toContain('ramses'); // accepted answers never reach the client

    const res = await request(app).post(`${base}/${s1.id}/answer`).set(auth).send({ answer: 'Tutankhamun' });
    expect(res.status).toBe(200);
    expect(res.body.result).toBe('WRONG');
    const events = await prisma.activityEvent.findMany({ where: { userId: visitor.id, stepId: s1.id } });
    expect(events.map((e) => e.type).sort()).toEqual(['ANSWER_WRONG', 'RIDDLE_OPENED']);
  });

  // Test 13
  it('right name with the wrong ordinal returns CLOSE', async () => {
    const { auth, base, s1, visitor } = await startedVisitor();
    const res = await request(app).post(`${base}/${s1.id}/answer`).set(auth).send({ answer: 'Ramses the third' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ result: 'CLOSE', message: 'Close, which one?' });
    const wrong = await prisma.activityEvent.count({ where: { userId: visitor.id, type: 'ANSWER_WRONG' } });
    expect(wrong).toBe(0);
  });

  // Test 14
  it('hint then correct answer awards 100; correct without hint awards 150', async () => {
    const { auth, base, s1, s2 } = await startedVisitor();

    const noHint = await request(app).post(`${base}/${s1.id}/answer`).set(auth).send({ answer: 'رمسيس الثاني' });
    expect(noHint.status).toBe(200);
    expect(noHint.body).toMatchObject({
      result: 'CORRECT',
      pointsAwarded: 150,
      totalPoints: 150,
      artifactName: 'Ramesses II',
      nextStepId: s2.id,
      questCompleted: false,
    });

    const hint = await request(app).post(`${base}/${s2.id}/hint`).set(auth);
    expect(hint.status).toBe(200);
    expect(hint.body.hint).toBe('Hint number 2');
    const hintAgain = await request(app).post(`${base}/${s2.id}/hint`).set(auth);
    expect(hintAgain.body.hint).toBe('Hint number 2');

    const withHint = await request(app).post(`${base}/${s2.id}/answer`).set(auth).send({ answer: 'ramesses 3' });
    expect(withHint.body).toMatchObject({ result: 'CORRECT', pointsAwarded: 100, totalPoints: 250 });

    const again = await request(app).post(`${base}/${s2.id}/answer`).set(auth).send({ answer: 'ramesses 3' });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('STEP_ALREADY_SOLVED');
  });

  // Test 15
  it('solving the last step completes the quest, awards the badge and issues one certificate', async () => {
    const { auth, base, s1, s2, s3, quest, visitor } = await startedVisitor();
    await request(app).post(`${base}/${s1.id}/answer`).set(auth).send({ answer: 'Ramesses II' });
    await request(app).post(`${base}/${s2.id}/answer`).set(auth).send({ answer: 'Ramesses III' });
    const last = await request(app).post(`${base}/${s3.id}/answer`).set(auth).send({ answer: 'حتشبسوت' });
    expect(last.status).toBe(200);
    expect(last.body).toMatchObject({
      result: 'CORRECT',
      questCompleted: true,
      nextStepId: null,
      badge: { name: 'Test Badge' },
      totalPoints: 450,
    });
    expect(last.body.certificate).toMatchObject({
      code: expect.stringMatching(/^MQ-[A-Z0-9]{4}-[A-Z0-9]{4}$/),
      visitorName: visitor.displayName,
      questTitle: quest.title,
      stepCount: 3,
      points: 450,
    });

    const progress = await prisma.questProgress.findUniqueOrThrow({
      where: { userId_questId: { userId: visitor.id, questId: quest.id } },
    });
    expect(progress.status).toBe('COMPLETED');
    expect(progress.completedAt).not.toBeNull();
    expect(await prisma.userBadge.count({ where: { userId: visitor.id, badgeId: quest.badge!.id } })).toBe(1);
    expect(await prisma.certificate.count({ where: { userId: visitor.id, questId: quest.id } })).toBe(1);
    expect(await prisma.activityEvent.count({ where: { userId: visitor.id, type: 'QUEST_COMPLETED' } })).toBe(1);

    const cert = await request(app).get(`/api/v1/me/certificates/${last.body.certificate.code}`).set(auth);
    expect(cert.status).toBe(200);
    const riddle = await request(app).get(`${base}/${s3.id}`).set(auth);
    expect(riddle.body.certificate.code).toBe(last.body.certificate.code);

    const me = await request(app).get('/api/v1/me/progress').set(auth);
    expect(me.body.totalPoints).toBe(450);
    expect(me.body.completed).toHaveLength(1);
    expect(me.body.badges).toHaveLength(1);
    expect(me.body.certificates).toHaveLength(1);
    expect(me.body.rank).toEqual(expect.any(Number));
  });

  it('an unpublished quest keeps progress but blocks new steps (403 QUEST_UNPUBLISHED)', async () => {
    const { auth, base, s1, quest } = await startedVisitor();
    await prisma.quest.update({ where: { id: quest.id }, data: { status: 'DRAFT' } });
    const res = await request(app).get(`${base}/${s1.id}`).set(auth);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('QUEST_UNPUBLISHED');
  });
});
