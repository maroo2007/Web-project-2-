import request from 'supertest';
import { createArtifact, createMuseum, createUser, login, makeApp, prisma } from './helpers';

const { app } = makeApp();
afterAll(() => prisma.$disconnect());

describe('role-based access control (backend middleware)', () => {
  // Test 7
  it('a visitor calling a staff route gets 403', async () => {
    const museum = await createMuseum();
    const visitor = await createUser('VISITOR');
    const token = await login(app, visitor.email);
    const res = await request(app)
      .get(`/api/v1/staff/museums/${museum.id}/artifacts`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN_ROLE');
  });

  it('no token on a protected route gets 401', async () => {
    const res = await request(app).get('/api/v1/me/progress');
    expect(res.status).toBe(401);
  });

  // Test 8
  it("a curator calling another museum's artifact gets 403", async () => {
    const mine = await createMuseum();
    const other = await createMuseum();
    const artifact = await createArtifact(other.id, 'Somebody Else', ['somebody else']);
    const curator = await createUser('CURATOR');
    await prisma.museumCurator.create({ data: { museumId: mine.id, userId: curator.id } });
    const token = await login(app, curator.email);

    const own = await request(app).get(`/api/v1/staff/museums/${mine.id}/artifacts`).set('Authorization', `Bearer ${token}`);
    expect(own.status).toBe(200);

    for (const path of [
      `/api/v1/staff/artifacts/${artifact.id}`,
      `/api/v1/staff/museums/${other.id}/artifacts`,
      `/api/v1/staff/museums/${other.id}/overview`,
    ]) {
      const res = await request(app).get(path).set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN_MUSEUM');
    }
    const patch = await request(app)
      .patch(`/api/v1/staff/artifacts/${artifact.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Hijacked' });
    expect(patch.status).toBe(403);
  });

  // Test 9
  it('a curator calling an admin route gets 403', async () => {
    const curator = await createUser('CURATOR');
    const token = await login(app, curator.email);
    for (const path of ['/api/v1/admin/users', '/api/v1/admin/stats', '/api/v1/admin/jobs']) {
      const res = await request(app).get(path).set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(403);
    }
  });

  it('a super admin cannot change their own role (409)', async () => {
    const admin = await createUser('SUPER_ADMIN');
    const token = await login(app, admin.email);
    const res = await request(app)
      .patch(`/api/v1/admin/users/${admin.id}/role`)
      .set('Authorization', `Bearer ${token}`)
      .send({ role: 'VISITOR' });
    expect(res.status).toBe(409);
  });
});
