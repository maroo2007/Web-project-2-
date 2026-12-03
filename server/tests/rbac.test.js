import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { loginAs, setup } from './helpers.js';

let app;
let ids;
let visitor;
let curator;
let admin;
beforeAll(async () => {
  ({ app, ids } = await setup());
  [visitor, curator, admin] = await Promise.all([loginAs(app, 'visitor'), loginAs(app, 'curator'), loginAs(app, 'admin')]);
});

describe('role-based access control (enforced on the server)', () => {
  it('rejects anonymous requests to protected routes with 401', async () => {
    expect((await request(app).get('/api/v1/users')).status).toBe(401);
    expect((await request(app).get('/api/v1/play/me')).status).toBe(401);
  });

  it('forbids visitors from staff and admin routes with 403', async () => {
    expect((await visitor.get('/api/v1/users')).status).toBe(403);
    expect((await visitor.get(`/api/v1/museums/${ids.museums['nile-valley']}/artifacts`)).status).toBe(403);
    expect((await visitor.post('/api/v1/museums').send({ slug: 'x-museum', name: 'X', city: 'Cairo', country: 'Egypt' })).status).toBe(403);
  });

  it('lets a curator manage only the museums they are assigned to', async () => {
    expect((await curator.get(`/api/v1/museums/${ids.museums['nile-valley']}/artifacts`)).status).toBe(200);
    const other = await curator.get(`/api/v1/museums/${ids.museums['nubian-heritage']}/artifacts`);
    expect(other.status).toBe(403);
    const otherArtifact = ids.artifacts['NHH-001'];
    expect((await curator.patch(`/api/v1/artifacts/${otherArtifact}`).send({ name: 'Hijacked' })).status).toBe(403);
    expect((await curator.get('/api/v1/users')).status).toBe(403);
  });

  it('lets a super admin create museums, create curators and assign staff', async () => {
    const museum = await admin
      .post('/api/v1/museums')
      .send({ slug: 'coptic-house', name: 'Coptic House', city: 'Cairo', country: 'Egypt' });
    expect(museum.status).toBe(201);
    const user = await admin.post('/api/v1/users').send({
      email: 'new.curator@musequest.test',
      displayName: 'New Curator',
      password: 'Curator2026x',
      role: 'curator',
      museumIds: [museum.body.museum.id],
    });
    expect(user.status).toBe(201);
    const staff = await admin.get(`/api/v1/museums/${museum.body.museum.id}/staff`);
    expect(staff.body.data.map((s) => s.email)).toEqual(['new.curator@musequest.test']);
  });

  it('blocks a super admin from demoting their own account', async () => {
    const me = await admin.get('/api/v1/auth/me');
    const res = await admin.patch(`/api/v1/users/${me.body.user.id}`).send({ role: 'visitor' });
    expect(res.status).toBe(400);
  });
});
