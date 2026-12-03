import request from 'supertest';
import { createMuseum, makeApp, prisma, uid } from './helpers';

const { app } = makeApp();
afterAll(() => prisma.$disconnect());

describe('public museums', () => {
  // Test 10
  it('GET /museums paginates and filters by city and search (meta totals correct)', async () => {
    const city = `City ${uid()}`;
    for (let i = 0; i < 5; i++) await createMuseum({ city, name: `Alpha Museum ${i} ${uid()}` });
    await createMuseum({ city, name: `Beta Gallery ${uid()}` });
    const inactive = await createMuseum({ city, name: `Alpha Closed ${uid()}` });
    await prisma.museum.update({ where: { id: inactive.id }, data: { isActive: false } });

    const page1 = await request(app).get('/api/v1/museums').query({ city, pageSize: 4, page: 1 });
    expect(page1.status).toBe(200);
    expect(page1.body.meta).toEqual({ page: 1, pageSize: 4, total: 6, totalPages: 2 });
    expect(page1.body.data).toHaveLength(4);
    expect(page1.body.data[0]).toEqual(
      expect.objectContaining({ id: expect.any(String), slug: expect.any(String), questCount: 0, artifactCount: 0 }),
    );

    const page2 = await request(app).get('/api/v1/museums').query({ city, pageSize: 4, page: 2 });
    expect(page2.body.data).toHaveLength(2);
    const ids = new Set([...page1.body.data, ...page2.body.data].map((m: { id: string }) => m.id));
    expect(ids.size).toBe(6);
    expect(ids.has(inactive.id)).toBe(false);

    const search = await request(app).get('/api/v1/museums').query({ city, q: 'alpha' });
    expect(search.body.meta.total).toBe(5);
    expect(search.body.data.every((m: { name: string }) => m.name.startsWith('Alpha Museum'))).toBe(true);

    const cities = await request(app).get('/api/v1/museums/cities');
    expect(cities.body.data).toContain(city);
  });

  it('rejects an invalid sort or page size with 400', async () => {
    const res = await request(app).get('/api/v1/museums').query({ sort: 'password', pageSize: 500 });
    expect(res.status).toBe(400);
  });

  it('unknown routes return the JSON 404 envelope', async () => {
    const res = await request(app).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
