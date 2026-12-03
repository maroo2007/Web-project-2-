import request from 'supertest';
import { createApp } from '../src/app.js';
import { migrate } from '../src/migrate.js';
import { demoAccounts, seed } from '../src/seed.js';

// Fresh in-memory database with the demo content (no generated activity,
// cheap bcrypt cost) and an Express app on top of it.
export async function setup({ activity = false } = {}) {
  await migrate();
  const ids = await seed({ activity, bcryptCost: 4 });
  const app = createApp();
  return { app, ids };
}

export async function loginAs(app, key) {
  const agent = request.agent(app);
  const acc = demoAccounts[key];
  const res = await agent.post('/api/v1/auth/login').send({ email: acc.email, password: acc.password });
  if (res.status !== 200) throw new Error(`login as ${key} failed: ${res.status} ${JSON.stringify(res.body)}`);
  return agent;
}

export const cookieValue = (res, name) =>
  (res.headers['set-cookie'] || []).find((c) => c.startsWith(`${name}=`))?.split(';')[0].slice(name.length + 1);
