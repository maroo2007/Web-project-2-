import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '../src/db.js';
import { loginAs, setup } from './helpers.js';

let app;
let ids;
let curator;
let admin;
beforeAll(async () => {
  ({ app, ids } = await setup({ activity: true }));
  [curator, admin] = await Promise.all([loginAs(app, 'curator'), loginAs(app, 'admin')]);
});

describe('dashboards, pagination and filtering', () => {
  it('returns aggregated stats with one row per day in the range', async () => {
    const res = await curator.get(`/api/v1/dashboard/museums/${ids.museums['nile-valley']}/stats?from=2026-01-01&to=2026-01-14`);
    expect(res.status).toBe(200);
    expect(res.body.daily).toHaveLength(14);
    expect(res.body.totals).toEqual(expect.objectContaining({ scans: expect.any(Number), hintRate: expect.any(Number) }));
    expect(res.body.funnel.length).toBe(8);
  });

  it('paginates the activity table on the server', async () => {
    const base = `/api/v1/dashboard/museums/${ids.museums['nile-valley']}/activity`;
    const page1 = await curator.get(`${base}?page=1&pageSize=5`);
    const page2 = await curator.get(`${base}?page=2&pageSize=5`);
    expect(page1.body.data).toHaveLength(5);
    expect(page1.body.pagination.total).toBeGreaterThan(10);
    expect(page1.body.pagination.totalPages).toBe(Math.ceil(page1.body.pagination.total / 5));
    expect(page2.body.data[0]).not.toEqual(page1.body.data[0]);
  });

  it('combines several filters in one query', async () => {
    const base = `/api/v1/dashboard/museums/${ids.museums['nile-valley']}/activity`;
    const res = await curator.get(`${base}?status=solved&via=qr&pageSize=100`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data.every((r) => r.completedAt && r.via === 'qr')).toBe(true);
    const bad = await curator.get(`${base}?status=maybe`);
    expect(bad.status).toBe(400);
  });

  it('treats SQL in a search filter as plain text', async () => {
    const res = await request(app).get(`/api/v1/museums?q=${encodeURIComponent("x' OR 1=1; DROP TABLE users; --")}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect((await db.one('SELECT COUNT(*)::int AS n FROM users')).n).toBeGreaterThan(30);
  });

  it('serves a public leaderboard without emails', async () => {
    const res = await request(app).get('/api/v1/leaderboard?period=all&limit=5');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(5);
    expect(res.body.data[0].points).toBeGreaterThanOrEqual(res.body.data[4].points);
    expect(JSON.stringify(res.body)).not.toMatch(/@/);
  });

  it('gives super admins platform-wide totals', async () => {
    const res = await admin.get('/api/v1/dashboard/platform');
    expect(res.status).toBe(200);
    expect(res.body.totals.museums).toBe(3);
    expect(res.body.signups).toHaveLength(30);
  });
});
