import request from 'supertest';
import { PASSWORD, createUser, makeApp, prisma, uid } from './helpers';

const { app } = makeApp();
const ORIGIN = 'http://localhost:5173';

function refreshCookie(res: request.Response): string {
  const raw = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
  const c = raw.find((x) => x.startsWith('mq_refresh='));
  if (!c) throw new Error('no refresh cookie');
  return c.split(';')[0];
}

afterAll(() => prisma.$disconnect());

describe('health', () => {
  // Test 1
  it('GET /api/health returns 200 with db ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', db: 'ok', jobs: 'ok' });
    expect(typeof res.body.uptimeSeconds).toBe('number');
  });
});

describe('auth', () => {
  // Test 2
  it('register creates a VISITOR, returns an access token and sets an httpOnly refresh cookie', async () => {
    const email = `new-${uid()}@test.musequest.app`;
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ displayName: 'New Visitor', email, password: 'Str0ng-pass!' });
    expect(res.status).toBe(201);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ email, role: 'VISITOR', isActive: true, museums: [] });
    expect(res.body.user.passwordHash).toBeUndefined();
    const cookie = ([] as string[]).concat(res.headers['set-cookie']).find((c) => c.startsWith('mq_refresh='))!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Path=\/api\/v1\/auth/);

    const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${res.body.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(email);

    const stored = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$12\$/); // bcrypt, cost 12
  });

  it('register rejects a weak password with 400 and field details', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ displayName: 'X', email: 'not-an-email', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.map((d: { path: string }) => d.path)).toEqual(
      expect.arrayContaining(['displayName', 'email', 'password']),
    );
  });

  // Test 3
  it('register rejects a display name that is only markup (XSS) instead of storing it', async () => {
    const email = `xss-${uid()}@test.musequest.app`;
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ displayName: '<script>alert(1)</script>', email, password: 'Passw0rd-123' });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe('displayName');
    expect(await prisma.user.findUnique({ where: { email } })).toBeNull();
  });

  it('register with an existing email returns 409', async () => {
    const user = await createUser('VISITOR');
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ displayName: 'Copy Cat', email: user.email.toUpperCase(), password: 'Str0ng-pass!' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  // Test 4
  it('login with a wrong password returns 401 with the generic message', async () => {
    const user = await createUser('VISITOR');
    const wrong = await request(app).post('/api/v1/auth/login').send({ email: user.email, password: 'Wr0ng-password' });
    const unknown = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: `nobody-${uid()}@test.musequest.app`, password: 'Wr0ng-password' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.message).toBe('Email or password is incorrect');
    expect(unknown.body.error.message).toBe(wrong.body.error.message);
  });

  // Test 5
  it('refresh rotates the token; reusing the old token returns 401 and revokes the family', async () => {
    const user = await createUser('VISITOR');
    const login = await request(app).post('/api/v1/auth/login').send({ email: user.email, password: PASSWORD });
    expect(login.status).toBe(200);
    const first = refreshCookie(login);

    const r1 = await request(app).post('/api/v1/auth/refresh').set('Cookie', first).set('Origin', ORIGIN);
    expect(r1.status).toBe(200);
    expect(r1.body.accessToken).toEqual(expect.any(String));
    expect(r1.body.user.id).toBe(user.id);
    const second = refreshCookie(r1);
    expect(second).not.toBe(first);

    const reuse = await request(app).post('/api/v1/auth/refresh').set('Cookie', first).set('Origin', ORIGIN);
    expect(reuse.status).toBe(401);
    expect(reuse.body.error.code).toBe('REFRESH_REUSED');

    // The whole family is revoked, including the newest token.
    const afterTheft = await request(app).post('/api/v1/auth/refresh').set('Cookie', second).set('Origin', ORIGIN);
    expect(afterTheft.status).toBe(401);
    const active = await prisma.refreshToken.count({ where: { userId: user.id, revokedAt: null } });
    expect(active).toBe(0);
  });

  it('refresh from a site outside the CORS allowlist is refused (CSRF check)', async () => {
    const user = await createUser('VISITOR');
    const login = await request(app).post('/api/v1/auth/login').send({ email: user.email, password: PASSWORD });
    const res = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookie(login))
      .set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ORIGIN_NOT_ALLOWED');
  });

  // Test 6
  it('a deactivated user cannot log in (403)', async () => {
    const user = await createUser('VISITOR', { isActive: false });
    const res = await request(app).post('/api/v1/auth/login').send({ email: user.email, password: PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_DEACTIVATED');
  });

  it('logout revokes the refresh token and clears the cookie', async () => {
    const user = await createUser('VISITOR');
    const login = await request(app).post('/api/v1/auth/login').send({ email: user.email, password: PASSWORD });
    const cookie = refreshCookie(login);
    const out = await request(app).post('/api/v1/auth/logout').set('Cookie', cookie).set('Origin', ORIGIN);
    expect(out.status).toBe(204);
    const again = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie).set('Origin', ORIGIN);
    expect(again.status).toBe(401);
  });
});
