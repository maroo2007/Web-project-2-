import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '../src/db.js';
import { cookieValue, loginAs, setup } from './helpers.js';

let app;
beforeAll(async () => {
  ({ app } = await setup());
});

describe('authentication', () => {
  it('registers a visitor, hashes the password with bcrypt and sets HTTP-only cookies', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'New.Explorer@Example.com', displayName: 'New Explorer', password: 'scarab2026' });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'new.explorer@example.com', role: 'visitor' });
    const cookies = res.headers['set-cookie'].join(';');
    expect(cookies).toMatch(/mq_access=.+HttpOnly/);
    expect(cookies).toMatch(/mq_refresh=.+HttpOnly/);
    const row = await db.one('SELECT password_hash FROM users WHERE email = $1', ['new.explorer@example.com']);
    expect(row.password_hash).toMatch(/^\$2[aby]\$/);
  });

  it('ignores a role field sent at registration (no self-promotion)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'sneaky@example.com', displayName: 'Sneaky', password: 'pyramid2026', role: 'super_admin' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('visitor');
  });

  it('rejects a duplicate email with 409 and a weak password with field errors', async () => {
    const dup = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'visitor@musequest.test', displayName: 'Again', password: 'whatever123' });
    expect(dup.status).toBe(409);
    const weak = await request(app).post('/api/v1/auth/register').send({ email: 'bad', displayName: 'x', password: 'short' });
    expect(weak.status).toBe(400);
    expect(Object.keys(weak.body.error.details.fields)).toEqual(expect.arrayContaining(['email', 'displayName', 'password']));
  });

  it('returns the same 401 for an unknown email and a wrong password', async () => {
    const a = await request(app).post('/api/v1/auth/login').send({ email: 'nobody@example.com', password: 'x1234567' });
    const b = await request(app).post('/api/v1/auth/login').send({ email: 'visitor@musequest.test', password: 'wrong1234' });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body.error.message).toBe(b.body.error.message);
  });

  it('rotates the refresh token and revokes the whole family when an old token is reused', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({ email: 'visitor@musequest.test', password: 'Visitor#Quest2026' });
    const first = cookieValue(login, 'mq_refresh');

    const rotated = await request(app).post('/api/v1/auth/refresh').set('Cookie', `mq_refresh=${first}`);
    expect(rotated.status).toBe(200);
    const second = cookieValue(rotated, 'mq_refresh');
    expect(second).toBeTruthy();
    expect(second).not.toBe(first);

    const reuse = await request(app).post('/api/v1/auth/refresh').set('Cookie', `mq_refresh=${first}`);
    expect(reuse.status).toBe(401);
    // The thief's reuse also killed the legitimate newer token.
    const afterTheft = await request(app).post('/api/v1/auth/refresh').set('Cookie', `mq_refresh=${second}`);
    expect(afterTheft.status).toBe(401);
  });

  it('returns the signed-in profile from /me and clears the session on logout', async () => {
    const agent = await loginAs(app, 'curator');
    const me = await agent.get('/api/v1/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.role).toBe('curator');
    expect(me.body.user.museums.map((m) => m.slug)).toEqual(['nile-valley', 'pharos-maritime']);
    expect((await agent.post('/api/v1/auth/logout')).status).toBe(204);
    // Signed out: /me answers "nobody" and protected routes refuse with 401.
    expect((await agent.get('/api/v1/auth/me')).body).toEqual({ user: null });
    expect((await agent.get('/api/v1/play/me')).status).toBe(401);
  });
});
