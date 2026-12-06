import request from 'supertest';
import { addDays, cairoDate } from '../src/lib/dates';
import { runReport } from '../src/modules/reports/reports.service';
import { createArtifact, createUser, gameFixture, login, makeApp, prisma } from './helpers';

const { app, jobs, storage } = makeApp();
afterAll(() => prisma.$disconnect());

async function curatorOf(museumId: string) {
  const curator = await createUser('CURATOR');
  await prisma.museumCurator.create({ data: { museumId, userId: curator.id } });
  const token = await login(app, curator.email);
  return { curator, auth: { Authorization: `Bearer ${token}` } };
}

// Smallest valid files for the magic-byte check.
const PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6300010000050001' +
    '0d0a2db40000000049454e44ae426082',
  'hex',
);

describe('reports (background job)', () => {
  // Test 16
  it('requesting a report returns 202, and running the job sets it READY with results', async () => {
    const { museum, quest } = await gameFixture();
    const { auth } = await curatorOf(museum.id);

    // Some activity to report on.
    const visitor = await createUser('VISITOR');
    const vAuth = { Authorization: `Bearer ${await login(app, visitor.email)}` };
    await request(app).post(`/api/v1/quests/${quest.id}/start`).set(vAuth);
    const base = `/api/v1/me/quests/${quest.id}/steps`;
    await request(app).get(`${base}/${quest.steps[0].id}`).set(vAuth);
    await request(app).post(`${base}/${quest.steps[0].id}/answer`).set(vAuth).send({ answer: 'nope' });
    await request(app).post(`${base}/${quest.steps[0].id}/answer`).set(vAuth).send({ answer: 'Ramesses II' });

    const today = cairoDate();
    const from = addDays(today, -7);
    const res = await request(app).post(`/api/v1/staff/museums/${museum.id}/reports`).set(auth).send({ from, to: today });
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ reportId: expect.any(String), status: 'QUEUED' });
    expect(jobs.queued).toContain(res.body.reportId);

    const notReady = await request(app).get(`/api/v1/staff/reports/${res.body.reportId}/download`).set(auth);
    expect(notReady.status).toBe(409);

    await runReport(res.body.reportId); // the pg-boss worker body

    const detail = await request(app).get(`/api/v1/staff/reports/${res.body.reportId}`).set(auth);
    expect(detail.status).toBe(200);
    expect(detail.body.report.status).toBe('READY');
    expect(detail.body.report.result.cards).toMatchObject({ riddleOpens: 1, correctAnswers: 1, activeVisitors: 1 });
    expect(detail.body.report.result.opensAndSolvesPerDay.length).toBeGreaterThanOrEqual(8);
    expect(detail.body.report.result.topArtifacts[0]).toMatchObject({ name: 'Ramesses II', opens: 1 });
    expect(detail.body.report.result.funnel).toEqual({ started: 1, halfway: 0, completed: 0 });

    const csv = await request(app).get(`/api/v1/staff/reports/${res.body.reportId}/download`).set(auth);
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.text).toContain('Riddle opens');

    const bad = await request(app)
      .post(`/api/v1/staff/museums/${museum.id}/reports`)
      .set(auth)
      .send({ from: today, to: from });
    expect(bad.status).toBe(400);
  });
});

describe('uploads (Cloudinary mocked)', () => {
  // Test 17
  it('uploading a non-image to the artifact photo endpoint returns 415', async () => {
    const { museum, artifacts } = await gameFixture();
    const { auth } = await curatorOf(museum.id);
    const before = storage.uploads;
    const res = await request(app)
      .post(`/api/v1/staff/artifacts/${artifacts.hat.id}/photos`)
      .set(auth)
      .field('altText', 'A statue photo')
      .attach('file', Buffer.from('%PDF-1.7 definitely not an image'), { filename: 'statue.jpg', contentType: 'image/jpeg' });
    expect(res.status).toBe(415);
    expect(res.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
    expect(storage.uploads).toBe(before);
  });

  it('a real PNG is uploaded, becomes the cover, and is deleted from storage with the photo', async () => {
    const { museum, artifacts } = await gameFixture();
    const { auth } = await curatorOf(museum.id);
    const res = await request(app)
      .post(`/api/v1/staff/artifacts/${artifacts.hat.id}/photos`)
      .set(auth)
      .field('altText', 'Seated statue of Hatshepsut')
      .attach('file', PNG, { filename: 'x.png', contentType: 'image/png' });
    expect(res.status).toBe(201);
    expect(res.body.photo).toMatchObject({ isCover: true, altText: 'Seated statue of Hatshepsut' });
    const del = await request(app).delete(`/api/v1/staff/artifacts/${artifacts.hat.id}/photos/${res.body.photo.id}`).set(auth);
    expect(del.status).toBe(204);
    expect(storage.removed.length).toBeGreaterThan(0);
  });
});

describe('curator content rules', () => {
  it('accepted answers that normalize to the same value are rejected (409); staff text is sanitized', async () => {
    const { museum } = await gameFixture();
    const { auth } = await curatorOf(museum.id);
    const created = await request(app)
      .post(`/api/v1/staff/museums/${museum.id}/artifacts`)
      .set(auth)
      .send({ name: 'Seti I', zone: 'Stairs <script>alert(1)</script>', facts: '<b>Bold</b> & true' });
    expect(created.status).toBe(201);
    expect(created.body.artifact.zone).toBe('Stairs');
    expect(created.body.artifact.facts).toBe('Bold & true');

    const dup = await request(app)
      .put(`/api/v1/staff/artifacts/${created.body.artifact.id}/answers`)
      .set(auth)
      .send({ answers: [{ text: 'Seti I', lang: 'EN' }, { text: 'king seti 1', lang: 'EN' }] });
    expect(dup.status).toBe(409);

    const ok = await request(app)
      .put(`/api/v1/staff/artifacts/${created.body.artifact.id}/answers`)
      .set(auth)
      .send({ answers: [{ text: 'Seti I', lang: 'EN' }, { text: 'سيتي الأول', lang: 'AR' }] });
    expect(ok.status).toBe(200);
    const test = await request(app)
      .post(`/api/v1/staff/artifacts/${created.body.artifact.id}/answers/test`)
      .set(auth)
      .send({ answer: 'Seti II' });
    expect(test.body).toEqual({ result: 'CLOSE' });
  });

  it('publishing needs 3 steps with answers (400 PUBLISH_REQUIREMENTS); an artifact in a step cannot be deleted', async () => {
    const { museum, artifacts } = await gameFixture();
    const { auth } = await curatorOf(museum.id);
    const noAnswers = await createArtifact(museum.id, 'Unnamed Head', []);
    const q = await request(app)
      .post(`/api/v1/staff/museums/${museum.id}/quests`)
      .set(auth)
      .send({ title: 'Draft trail', description: 'A draft trail for testing.', badgeName: 'Drafter' });
    expect(q.status).toBe(201);
    const qid = q.body.quest.id;
    const steps = await request(app)
      .put(`/api/v1/staff/quests/${qid}/steps`)
      .set(auth)
      .send({
        steps: [artifacts.r2.id, noAnswers.id].map((artifactId) => ({
          artifactId,
          riddle: 'A riddle that is long enough to be valid.',
          hint: 'A hint',
        })),
      });
    expect(steps.status).toBe(200);
    expect(steps.body.quest.steps).toHaveLength(2);

    const publish = await request(app).post(`/api/v1/staff/quests/${qid}/publish`).set(auth);
    expect(publish.status).toBe(400);
    expect(publish.body.error.code).toBe('PUBLISH_REQUIREMENTS');
    expect(publish.body.error.details.length).toBeGreaterThanOrEqual(2);

    const del = await request(app).delete(`/api/v1/staff/artifacts/${noAnswers.id}`).set(auth);
    expect(del.status).toBe(409);
    expect(del.body.error.code).toBe('ARTIFACT_IN_USE');
  });
});
