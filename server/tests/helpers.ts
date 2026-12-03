import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import type { Role } from '@prisma/client';
import type { Express } from 'express';
import request from 'supertest';
import { createApp } from '../src/app';
import type { JobQueue } from '../src/deps';
import { normalizeAnswer } from '../src/lib/answerMatcher';
import { prisma } from '../src/lib/prisma';
import type { StorageDriver } from '../src/storage/types';

export { prisma };

/** Storage is mocked: nothing leaves the machine (test 17 runs with Cloudinary mocked). */
export function fakeStorage(): StorageDriver & { uploads: number; removed: string[] } {
  const s = {
    name: 'fake',
    uploads: 0,
    removed: [] as string[],
    async upload() {
      s.uploads++;
      const id = randomUUID();
      return { url: `https://res.cloudinary.test/${id}.jpg`, publicId: `test/${id}` };
    },
    async remove(publicId: string) {
      s.removed.push(publicId);
    },
  };
  return s;
}

/** Job queue fake: records the report ids; tests run the worker body directly. */
export function fakeJobs(): JobQueue & { queued: string[] } {
  const q = {
    queued: [] as string[],
    async enqueueReport(reportId: string) {
      q.queued.push(reportId);
      return randomUUID();
    },
    isHealthy: () => true,
  };
  return q;
}

export function makeApp() {
  const storage = fakeStorage();
  const jobs = fakeJobs();
  const app = createApp({ storage, jobs });
  return { app, storage, jobs };
}

export const uid = () => randomUUID().slice(0, 8);
export const PASSWORD = 'Passw0rd-123';
const HASH = bcrypt.hashSync(PASSWORD, 4);

export async function createUser(role: Role = 'VISITOR', overrides: { isActive?: boolean; name?: string } = {}) {
  const id = uid();
  return prisma.user.create({
    data: {
      email: `${role.toLowerCase()}-${id}@test.musequest.app`,
      displayName: overrides.name ?? `${role} ${id}`,
      passwordHash: HASH,
      role,
      isActive: overrides.isActive ?? true,
    },
  });
}

export async function login(app: Express, email: string, password = PASSWORD) {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.accessToken as string;
}

export async function createMuseum(overrides: { city?: string; name?: string } = {}) {
  const id = uid();
  return prisma.museum.create({
    data: {
      name: overrides.name ?? `Test Museum ${id}`,
      slug: `test-museum-${id}`,
      city: overrides.city ?? 'Testville',
      description: 'A museum created by the automated tests.',
    },
  });
}

export async function createArtifact(museumId: string, name: string, answers: string[]) {
  const seen = new Set<string>();
  return prisma.artifact.create({
    data: {
      museumId,
      name,
      zone: 'Hall A',
      facts: `${name} fact.`,
      answers: {
        create: answers
          .map((text) => ({ text, lang: /[؀-ۿ]/.test(text) ? ('AR' as const) : ('EN' as const), normalized: normalizeAnswer(text) }))
          .filter((a) => !seen.has(a.normalized) && seen.add(a.normalized)),
      },
    },
  });
}

/** A published quest whose steps are the given artifacts, in order. */
export async function createQuest(museumId: string, artifactIds: string[], status: 'PUBLISHED' | 'DRAFT' = 'PUBLISHED') {
  return prisma.quest.create({
    data: {
      museumId,
      title: `Trail ${uid()}`,
      description: 'A trail created by the automated tests.',
      status,
      publishedAt: status === 'PUBLISHED' ? new Date() : null,
      badge: { create: { name: 'Test Badge' } },
      steps: {
        create: artifactIds.map((artifactId, i) => ({
          artifactId,
          position: i + 1,
          riddle: `Riddle number ${i + 1} about a statue you must find.`,
          hint: `Hint number ${i + 1}`,
        })),
      },
    },
    include: { steps: { orderBy: { position: 'asc' } }, badge: true },
  });
}

/** Museum + 3 artifacts (Ramesses II, Ramesses III, Hatshepsut) + published quest. */
export async function gameFixture() {
  const museum = await createMuseum();
  const r2 = await createArtifact(museum.id, 'Ramesses II', ['Ramesses II', 'ramses ii', 'رمسيس الثاني']);
  const r3 = await createArtifact(museum.id, 'Ramesses III', ['Ramesses III', 'رمسيس الثالث']);
  const hat = await createArtifact(museum.id, 'Hatshepsut', ['Hatshepsut', 'حتشبسوت']);
  const quest = await createQuest(museum.id, [r2.id, r3.id, hat.id]);
  return { museum, artifacts: { r2, r3, hat }, quest };
}
