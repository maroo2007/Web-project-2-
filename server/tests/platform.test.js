import express from 'express';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '../src/db.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { rateLimit } from '../src/middleware/rateLimit.js';
import { processJobs } from '../src/services/jobs.js';
import { loginAs, setup } from './helpers.js';

let app;
let ids;
let curator;
beforeAll(async () => {
  ({ app, ids } = await setup({ activity: true }));
  curator = await loginAs(app, 'curator');
});

describe('platform concerns', () => {
  it('exposes a health check at /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', database: 'up' });
  });

  it('answers unknown API routes with a JSON 404 from the central error handler', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects cross-origin requests from origins not on the allow list', async () => {
    const res = await request(app).get('/api/v1/museums').set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
    const ok = await request(app).get('/api/v1/museums').set('Origin', 'http://localhost:5173');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('strips HTML from stored text to prevent stored XSS', async () => {
    const res = await curator
      .post(`/api/v1/museums/${ids.museums['nile-valley']}/artifacts`)
      .send({ code: 'NVM-099', name: 'Bust <script>alert(1)</script><b>of Nefertiti</b>', description: '<img src=x onerror=alert(1)>Painted limestone' });
    expect(res.status).toBe(201);
    expect(res.body.artifact.name).toBe('Bust of Nefertiti');
    expect(res.body.artifact.description).toBe('Painted limestone');
  });

  it('limits request rates and answers 429 with Retry-After', async () => {
    const tiny = express();
    tiny.get('/x', rateLimit({ name: 'test', max: 3, windowSec: 60, keyFn: () => 'same-client' }), (_req, res) => res.json({ ok: true }));
    tiny.use(errorHandler);
    const codes = [];
    for (let i = 0; i < 5; i++) codes.push((await request(tiny).get('/x')).status);
    expect(codes).toEqual([200, 200, 200, 429, 429]);
    const last = await request(tiny).get('/x');
    expect(Number(last.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('queues a report request (202) and the background worker generates it', async () => {
    const museumId = ids.museums['nile-valley'];
    const queued = await curator.post(`/api/v1/museums/${museumId}/reports`).send({ from: '2020-01-01', to: '2030-12-31' });
    expect(queued.status).toBe(202);
    const list = await curator.get(`/api/v1/museums/${museumId}/reports`);
    expect(list.body.pending).toHaveLength(1);

    const results = await processJobs();
    expect(results[0]).toMatchObject({ id: queued.body.job.id, status: 'done' });
    const after = await curator.get(`/api/v1/museums/${museumId}/reports`);
    expect(after.body.pending).toHaveLength(0);
    expect(after.body.data[0].data.totals.scans).toBeGreaterThan(0);
    const note = await curator.get('/api/v1/notifications?unread=true');
    expect(note.body.data.some((n) => n.type === 'report_ready')).toBe(true);
  });

  it('protects the cron worker with a secret and enqueues daily reports for every museum', async () => {
    expect((await request(app).get('/api/v1/jobs/cron')).status).toBe(401);
    const res = await request(app).get('/api/v1/jobs/cron').set('Authorization', 'Bearer test-cron-secret');
    expect(res.status).toBe(200);
    const done = await db.one(`SELECT COUNT(*)::int AS n FROM jobs WHERE type = 'museum_report' AND status = 'done'`);
    expect(done.n).toBeGreaterThanOrEqual(3);
  });

  it('rejects uploads that are not real images', async () => {
    const res = await curator
      .post(`/api/v1/artifacts/${ids.artifacts['NVM-001']}/image`)
      .attach('image', Buffer.from('<?php echo "hi"; ?> not an image at all'), { filename: 'evil.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
  });
});
