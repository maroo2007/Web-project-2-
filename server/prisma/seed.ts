/* eslint-disable no-console */
// npm run seed (server). Idempotent: upserts by email, slug and (museum, name).
// 1. three demo accounts (+ a Tahrir curator), 2. the GEM with 26 artifacts and
// 3 published trails from gem-riddles.json, 3. the Egyptian Museum (Tahrir) with
// 6 artifacts and 1 trail, 4. ~120 demo visitors with 90 days of activity,
// 5. past daily reports. Master doc 10.7.
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcrypt';
import { Prisma, PrismaClient, type EventType, type Lang } from '@prisma/client';
import { slugify } from '@musequest/shared';
import { normalizeAnswer } from '../src/lib/answerMatcher';
import { certificateCode } from '../src/lib/codes';
import { addDays, cairoDate, cairoDayStart, dateOnly } from '../src/lib/dates';
import { buildOverview } from '../src/modules/analytics/analytics.service';
import { DIFFICULTY, GEM_PERIODS, ORDINAL_STOPS, TAHRIR, TAHRIR_STOPS, type SeedStop } from './seed/tahrir';

const prisma = new PrismaClient();
const ROOT = path.resolve(__dirname, '..', '..');
const BCRYPT_COST = 12;
const DEMO_DOMAIN = 'demo.musequest.app';
const DEMO_VISITOR_COUNT = 120;
const DAY = 86_400_000;
const MIN = 60_000;

// ------------------------------------------------------------------ helpers

function env(name: string, fallback: string) {
  const v = process.env[name];
  return v && v.trim() ? v.trim() : fallback;
}

/** Deterministic PRNG so every fresh seed produces the same demo data. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20251101);
const between = (min: number, max: number) => min + rand() * (max - min);
const chance = (p: number) => rand() < p;
const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)];

const isArabic = (s: string) => /[؀-ۿ]/.test(s);

function answersFor(official: string, accept: string[]) {
  const seen = new Set<string>();
  const out: { text: string; lang: Lang; normalized: string }[] = [];
  for (const raw of [official, ...accept]) {
    const text = raw.trim().slice(0, 80);
    const normalized = normalizeAnswer(text).slice(0, 80);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    out.push({ text, lang: isArabic(text) ? 'AR' : 'EN', normalized });
  }
  return out;
}

function materialFrom(facts: string): string | null {
  const m = facts.match(/\b((?:pink|red|black|grey|gray|green|painted|gilded)\s+)?(granite|quartzite|limestone|sandstone|diorite|basalt|greywacke|calcite|alabaster|wood|gold)\b/i);
  if (!m) return null;
  const s = m[0];
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

interface ManifestEntry {
  file: string;
  alt?: string;
  credit?: string;
  source?: string;
}

interface Manifest {
  museums?: Record<string, ManifestEntry>;
  artifacts?: Record<string, ManifestEntry>;
}

/** The photo manifest may key a stop by its id or by the slug of its name (nefer, tutankhamun). */
function photoFor(manifest: Manifest | null, stop: SeedStop): ManifestEntry | undefined {
  const a = manifest?.artifacts;
  if (!a) return undefined;
  return a[stop.id] ?? a[slugify(stop.name)];
}

function loadManifest(): Manifest | null {
  const p = path.join(ROOT, 'client', 'public', 'images', 'manifest.json');
  if (!existsSync(p)) return null;
  try {
    return JSON.parse(readFileSync(p, 'utf8')) as Manifest;
  } catch (err) {
    console.warn(`Could not read ${p}: ${(err as Error).message}`);
    return null;
  }
}

// ------------------------------------------------------------------ accounts

async function upsertUser(email: string, password: string, displayName: string, role: 'SUPER_ADMIN' | 'CURATOR' | 'VISITOR', createdAt?: Date) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  return prisma.user.upsert({
    where: { email: email.toLowerCase() },
    create: { email: email.toLowerCase(), passwordHash, displayName, role, ...(createdAt ? { createdAt } : {}) },
    update: { passwordHash, role, isActive: true, displayName },
  });
}

// ------------------------------------------------------------------ content

interface MuseumSeed {
  slug: string;
  name: string;
  city: string;
  description: string;
  trails: { title: string; description: string; badge: string; stops: string[] }[];
  stops: SeedStop[];
  createdAt: Date;
}

function gemSeed(): MuseumSeed {
  const gem = JSON.parse(readFileSync(path.join(ROOT, 'gem-riddles.json'), 'utf8')) as {
    trails: { number: number; title: string; description: string; stops: string[] }[];
    stops: {
      id: string;
      zone: string;
      answer: string;
      accept: string[];
      riddle: string;
      hint: string;
      facts: string;
      sources: { title: string; url: string }[];
      confidence: string;
    }[];
  };
  return {
    slug: 'grand-egyptian-museum',
    name: 'Grand Egyptian Museum',
    city: 'Giza',
    description:
      'The largest archaeological museum in the world, beside the Giza pyramids, officially opened on 1 November 2025. ' +
      'Its Grand Hall, Grand Staircase and galleries hold more than 50,000 objects, including the complete Tutankhamun collection.',
    createdAt: new Date(Date.now() - 140 * DAY),
    trails: gem.trails
      .sort((a, b) => a.number - b.number)
      .map((t) => ({ title: t.title, description: t.description, badge: t.title, stops: t.stops })),
    stops: gem.stops.map((s) => ({
      id: s.id,
      name: s.answer,
      zone: s.zone,
      riddle: s.riddle,
      hint: s.hint,
      facts: s.facts,
      period: GEM_PERIODS[s.id],
      material: materialFrom(s.facts) ?? undefined,
      accept: s.accept,
      sources: s.sources,
      ...(s.confidence !== 'high' ? { confidence: s.confidence } : {}),
    })) as SeedStop[],
  };
}

function tahrirSeed(): MuseumSeed {
  return {
    slug: TAHRIR.slug,
    name: TAHRIR.name,
    city: TAHRIR.city,
    description: TAHRIR.description,
    createdAt: new Date(Date.now() - 120 * DAY),
    trails: [{ ...TAHRIR.trail, stops: TAHRIR_STOPS.map((s) => s.id) }],
    stops: TAHRIR_STOPS,
  };
}

interface SeededQuest {
  id: string;
  museumId: string;
  title: string;
  badgeId: string;
  steps: { id: string; stopId: string; artifactName: string }[];
}

async function seedMuseum(def: MuseumSeed, manifest: Manifest | null): Promise<{ museumId: string; quests: SeededQuest[] }> {
  const cover = manifest?.museums?.[def.slug];
  const museum = await prisma.museum.upsert({
    where: { slug: def.slug },
    create: {
      slug: def.slug,
      name: def.name,
      city: def.city,
      description: def.description,
      coverUrl: cover?.file ?? null,
      createdAt: def.createdAt,
    },
    update: {
      name: def.name,
      city: def.city,
      description: def.description,
      isActive: true,
      ...(cover ? { coverUrl: cover.file, coverPublicId: null } : {}),
    },
  });

  const artifactIdByStop = new Map<string, string>();
  for (const s of def.stops) {
    const sources = (s.sources ?? []).map((x) => `${x.title}: ${x.url}`);
    const confidence = (s as SeedStop & { confidence?: string }).confidence;
    if (confidence) sources.push('Location on display: check on a museum visit before launch.');
    const photo = photoFor(manifest, s);
    if (photo?.credit) sources.push(`Photo: ${photo.credit}${photo.source ? ` (${photo.source})` : ''}`);
    const data = {
      zone: s.zone,
      facts: s.facts,
      period: s.period ?? null,
      material: s.material ?? null,
      sourcesNote: sources.join('\n').slice(0, 2000) || null,
    };
    const a = await prisma.artifact.upsert({
      where: { museumId_name: { museumId: museum.id, name: s.name } },
      create: { museumId: museum.id, name: s.name, ...data, createdAt: def.createdAt },
      update: data,
    });
    artifactIdByStop.set(s.id, a.id);

    await prisma.$transaction([
      prisma.artifactAnswer.deleteMany({ where: { artifactId: a.id } }),
      prisma.artifactAnswer.createMany({ data: answersFor(s.name, s.accept).map((x) => ({ ...x, artifactId: a.id })) }),
    ]);

    if (photo) {
      const publicId = `seed/${s.id}`;
      const altText = (photo.alt || `${s.name}, ${s.zone}`).slice(0, 200);
      await prisma.artifactPhoto.updateMany({ where: { artifactId: a.id, isCover: true, NOT: { publicId } }, data: { isCover: false } });
      await prisma.artifactPhoto.upsert({
        where: { publicId },
        create: { artifactId: a.id, url: photo.file, publicId, altText, isCover: true },
        update: { artifactId: a.id, url: photo.file, altText, isCover: true },
      });
    }
  }

  const stopById = new Map(def.stops.map((s) => [s.id, s]));
  const quests: SeededQuest[] = [];
  for (const [ti, t] of def.trails.entries()) {
    const publishedAt = new Date(def.createdAt.getTime() + (ti + 1) * DAY);
    let quest = await prisma.quest.findFirst({ where: { museumId: museum.id, title: t.title } });
    if (!quest) {
      quest = await prisma.quest.create({
        data: {
          museumId: museum.id,
          title: t.title,
          description: t.description,
          status: 'PUBLISHED',
          publishedAt,
          createdAt: publishedAt,
        },
      });
    } else {
      quest = await prisma.quest.update({
        where: { id: quest.id },
        data: { description: t.description, status: 'PUBLISHED', publishedAt: quest.publishedAt ?? publishedAt },
      });
    }
    const badge = await prisma.badge.upsert({
      where: { questId: quest.id },
      create: { questId: quest.id, name: t.badge },
      update: { name: t.badge },
    });

    const existing = await prisma.questStep.findMany({ where: { questId: quest.id } });
    const sameOrder =
      existing.length === t.stops.length &&
      t.stops.every((id, i) => existing.find((e) => e.position === i + 1)?.artifactId === artifactIdByStop.get(id));
    if (!sameOrder && existing.length) {
      // Content changed between seeds: only possible when nobody has history on these steps.
      await prisma.questStep.updateMany({ where: { questId: quest.id }, data: { position: { increment: 10_000 } } });
    }
    const steps: SeededQuest['steps'] = [];
    for (const [i, stopId] of t.stops.entries()) {
      const s = stopById.get(stopId)!;
      const next = t.stops[i + 1] ? stopById.get(t.stops[i + 1])! : null;
      const data = {
        position: i + 1,
        riddle: s.riddle,
        hint: s.hint,
        nextClue: next ? `Head to: ${next.zone}` : null,
      };
      const artifactId = artifactIdByStop.get(stopId)!;
      const step = await prisma.questStep.upsert({
        where: { questId_artifactId: { questId: quest.id, artifactId } },
        create: { questId: quest.id, artifactId, ...data },
        update: data,
      });
      steps.push({ id: step.id, stopId, artifactName: s.name });
    }
    quests.push({ id: quest.id, museumId: museum.id, title: quest.title, badgeId: badge.id, steps });
  }
  return { museumId: museum.id, quests };
}

// ------------------------------------------------------------------ demo activity

const FIRST = [
  'Omar', 'Mariam', 'Youssef', 'Nour', 'Ahmed', 'Salma', 'Karim', 'Laila', 'Hassan', 'Farida', 'Mostafa', 'Habiba',
  'Ali', 'Yasmin', 'Tarek', 'Dina', 'Khaled', 'Rana', 'Amr', 'Hana', 'Ziad', 'Malak', 'Sherif', 'Aya', 'Mahmoud',
  'Jana', 'Adam', 'Emma', 'Lucas', 'Sofia', 'Noah', 'Mia', 'Leo', 'Chloe', 'Daniel', 'Hiro', 'Yuki', 'Ana', 'Mateo',
  'Isabel', 'Priya', 'Arjun', 'Fatima', 'Ibrahim', 'Zainab', 'Samir', 'Clara', 'Jonas', 'Elif', 'Can',
];
const LAST = [
  'Hassan', 'Mansour', 'Fawzy', 'Saleh', 'Nabil', 'Abdelrahman', 'Farouk', 'Gamal', 'Kamel', 'Shawky', 'Ezzat',
  'Rashad', 'Lotfy', 'Badawi', 'Soliman', 'Haddad', 'Khalil', 'Smith', 'Martin', 'Rossi', 'Garcia', 'Muller',
  'Tanaka', 'Silva', 'Novak', 'Kaya', 'Dubois', 'Jensen', 'Patel', 'Costa',
];

interface SimEvent {
  museumId: string;
  userId: string;
  stepId: string;
  type: EventType;
  createdAt: Date;
}

interface SimBatch {
  progress: Prisma.QuestProgressCreateManyInput[];
  completions: Prisma.StepCompletionCreateManyInput[];
  hints: Prisma.HintUseCreateManyInput[];
  events: SimEvent[];
  badges: Prisma.UserBadgeCreateManyInput[];
  certificates: Prisma.CertificateCreateManyInput[];
}

const newBatch = (): SimBatch => ({ progress: [], completions: [], hints: [], events: [], badges: [], certificates: [] });

/**
 * Plays one visitor through one trail from `start`: opens each riddle, sometimes
 * reveals the hint, makes wrong (or close) guesses on harder stops, and may give up.
 */
function simulate(
  batch: SimBatch,
  userId: string,
  quest: SeededQuest,
  start: Date,
  opts: { now: number; forceSolve?: number; giveUp?: boolean } = { now: Date.now() },
) {
  const progressId = randomUUID();
  let t = start.getTime();
  let points = 0;
  let last = t;
  let solvedCount = 0;
  for (const [i, step] of quest.steps.entries()) {
    if (opts.forceSolve !== undefined && i >= opts.forceSolve) break;
    if (t > opts.now - 5 * MIN) break;
    const d = DIFFICULTY[step.stopId] ?? 0.2;
    const ev = (type: EventType, at: number) =>
      at <= opts.now &&
      batch.events.push({ museumId: quest.museumId, userId, stepId: step.id, type, createdAt: new Date(at) });

    ev('RIDDLE_OPENED', t);
    t += between(1, 4) * MIN;
    const wrongs = Math.floor(rand() * (1 + 5 * d));
    for (let w = 0; w < wrongs; w++) {
      ev(ORDINAL_STOPS.has(step.stopId) && chance(0.35) ? 'ANSWER_CLOSE' : 'ANSWER_WRONG', t);
      t += between(0.5, 2.5) * MIN;
    }
    const usedHint = opts.forceSolve === undefined ? chance(0.12 + 0.6 * d) : i === 1;
    if (usedHint && t <= opts.now) {
      ev('HINT_USED', t);
      batch.hints.push({ progressId, stepId: step.id, usedAt: new Date(t) });
      t += between(1, 3) * MIN;
    }
    const quits = opts.forceSolve === undefined && opts.giveUp !== false && chance(0.025 + 0.28 * d);
    if (quits || t > opts.now) {
      last = Math.min(t, opts.now - MIN);
      break;
    }
    const awarded = 100 + (usedHint ? 0 : 50);
    points += awarded;
    solvedCount++;
    ev('STEP_SOLVED', t);
    batch.completions.push({ progressId, stepId: step.id, usedHint, pointsAwarded: awarded, completedAt: new Date(t) });
    last = t;
    t += between(3, 12) * MIN;
    // Some visitors simply stop for the day and come back another time (or never).
    if (opts.forceSolve === undefined && chance(0.05)) {
      if (chance(0.5)) break;
      t += between(1, 6) * DAY;
    }
  }
  const completed = solvedCount === quest.steps.length;
  if (completed) {
    batch.events.push({
      museumId: quest.museumId,
      userId,
      stepId: quest.steps.at(-1)!.id,
      type: 'QUEST_COMPLETED',
      createdAt: new Date(last),
    });
    batch.badges.push({ userId, badgeId: quest.badgeId, awardedAt: new Date(last) });
    batch.certificates.push({ code: certificateCode(), userId, questId: quest.id, issuedAt: new Date(last) });
  }
  batch.progress.push({
    id: progressId,
    userId,
    questId: quest.id,
    status: completed ? 'COMPLETED' : 'IN_PROGRESS',
    points,
    startedAt: start,
    completedAt: completed ? new Date(last) : null,
    lastActivityAt: new Date(Math.max(last, start.getTime())),
  });
}

async function writeBatch(b: SimBatch) {
  await prisma.questProgress.createMany({ data: b.progress });
  await prisma.stepCompletion.createMany({ data: b.completions });
  await prisma.hintUse.createMany({ data: b.hints, skipDuplicates: true });
  await prisma.userBadge.createMany({ data: b.badges, skipDuplicates: true });
  await prisma.certificate.createMany({ data: b.certificates, skipDuplicates: true });
  const events = [...b.events].sort((x, y) => x.createdAt.getTime() - y.createdAt.getTime());
  for (let i = 0; i < events.length; i += 2000) {
    await prisma.activityEvent.createMany({ data: events.slice(i, i + 2000) });
  }
}

async function seedDemoActivity(quests: SeededQuest[], visitorId: string) {
  const now = Date.now();
  const [gem1, gem2, gem3, tahrir] = quests;

  // The documented visitor account: one finished trail, one in progress.
  if ((await prisma.questProgress.count({ where: { userId: visitorId } })) === 0) {
    const b = newBatch();
    simulate(b, visitorId, gem1, new Date(now - 12 * DAY), { now, forceSolve: gem1.steps.length });
    simulate(b, visitorId, gem2, new Date(now - 2 * DAY), { now, forceSolve: 3 });
    await writeBatch(b);
    console.log('  demo visitor: 1 trail completed, 1 in progress');
  }

  const existing = await prisma.user.count({ where: { email: { endsWith: `@${DEMO_DOMAIN}` } } });
  if (existing > 0) {
    console.log(`  ${existing} demo visitors already exist, activity left as is`);
    return;
  }

  const demoHash = await bcrypt.hash('DemoVisitor12345!', BCRYPT_COST);
  const users: Prisma.UserCreateManyInput[] = [];
  const used = new Set<string>();
  for (let i = 0; i < DEMO_VISITOR_COUNT; i++) {
    let first = pick(FIRST);
    let last = pick(LAST);
    while (used.has(`${first} ${last}`)) {
      first = pick(FIRST);
      last = pick(LAST);
    }
    used.add(`${first} ${last}`);
    // More sign-ups recently than 90 days ago.
    const daysAgo = 90 * (1 - Math.sqrt(rand()));
    users.push({
      id: randomUUID(),
      displayName: `${first} ${last}`,
      email: `${first}.${last}.${i + 1}@${DEMO_DOMAIN}`.toLowerCase(),
      passwordHash: demoHash,
      role: 'VISITOR',
      createdAt: new Date(now - daysAgo * DAY - between(0, 12) * 60 * MIN),
    });
  }
  await prisma.user.createMany({ data: users });

  const b = newBatch();
  for (const u of users) {
    const signup = (u.createdAt as Date).getTime();
    const plan: SeededQuest[] = [];
    if (chance(0.85)) plan.push(gem1);
    if (chance(0.45)) plan.push(gem2);
    if (chance(0.4)) plan.push(gem3);
    if (chance(0.3)) plan.push(tahrir);
    if (!plan.length) plan.push(pick([gem1, tahrir]));
    let start = signup + between(5, 90) * MIN;
    for (const q of plan) {
      if (start > now - 20 * MIN) break;
      simulate(b, u.id as string, q, new Date(start), { now });
      start += between(0.2, 9) * DAY;
    }
  }
  await writeBatch(b);
  console.log(
    `  ${users.length} demo visitors, ${b.progress.length} trail runs, ${b.completions.length} solved steps, ${b.events.length} events`,
  );
}

async function seedReports(museumIds: string[], curatorId: string) {
  const today = cairoDate();
  let made = 0;
  for (const museumId of museumIds) {
    for (let back = 7; back >= 1; back--) {
      const day = addDays(today, -back);
      const exists = await prisma.report.findFirst({ where: { museumId, type: 'DAILY', rangeFrom: dateOnly(day) } });
      if (exists) continue;
      const result = await buildOverview({ museumId, from: day, to: day });
      const createdAt = new Date(cairoDayStart(addDays(day, 1)).getTime() + 7 * 60 * MIN);
      await prisma.report.create({
        data: {
          museumId,
          type: 'DAILY',
          rangeFrom: dateOnly(day),
          rangeTo: dateOnly(day),
          status: 'READY',
          result: result as unknown as Prisma.InputJsonValue,
          createdAt,
          finishedAt: new Date(createdAt.getTime() + 2000),
        },
      });
      made++;
    }
  }
  // One custom report requested by the demo curator for the GEM.
  const gemId = museumIds[0];
  const from = addDays(today, -30);
  const to = addDays(today, -1);
  const custom = await prisma.report.findFirst({ where: { museumId: gemId, type: 'CUSTOM', requestedBy: curatorId } });
  if (!custom) {
    const result = await buildOverview({ museumId: gemId, from, to });
    await prisma.report.create({
      data: {
        museumId: gemId,
        requestedBy: curatorId,
        type: 'CUSTOM',
        rangeFrom: dateOnly(from),
        rangeTo: dateOnly(to),
        status: 'READY',
        result: result as unknown as Prisma.InputJsonValue,
        createdAt: new Date(Date.now() - 3 * 60 * MIN),
        finishedAt: new Date(Date.now() - 3 * 60 * MIN + 1500),
      },
    });
    made++;
  }
  console.log(`  ${made} reports created`);
}

// ------------------------------------------------------------------ main

async function main() {
  console.log('Seeding MuseQuest...');
  const manifest = loadManifest();
  console.log(manifest ? '  photo manifest found: museum covers and artifact photos will be set' : '  no photo manifest: seeding without photos');

  const admin = await upsertUser(env('SEED_ADMIN_EMAIL', 'admin@musequest.app'), env('SEED_ADMIN_PASSWORD', 'Admin12345!'), 'Platform Admin', 'SUPER_ADMIN', new Date(Date.now() - 150 * DAY));
  const curator = await upsertUser(env('SEED_CURATOR_EMAIL', 'curator@musequest.app'), env('SEED_CURATOR_PASSWORD', 'Curator12345!'), 'Mona Curator', 'CURATOR', new Date(Date.now() - 145 * DAY));
  const tahrirCurator = await upsertUser('tahrir.curator@musequest.app', env('SEED_CURATOR_PASSWORD', 'Curator12345!'), 'Tarek Tahrir', 'CURATOR', new Date(Date.now() - 125 * DAY));
  const visitor = await upsertUser(env('SEED_VISITOR_EMAIL', 'visitor@musequest.app'), env('SEED_VISITOR_PASSWORD', 'Visitor12345!'), 'Demo Visitor', 'VISITOR', new Date(Date.now() - 20 * DAY));
  console.log(`  accounts: ${admin.email}, ${curator.email}, ${visitor.email} (+ ${tahrirCurator.email})`);

  const gem = await seedMuseum(gemSeed(), manifest);
  const tahrir = await seedMuseum(tahrirSeed(), manifest);
  console.log(`  museums: GEM (${gem.quests.length} trails), Egyptian Museum Tahrir (${tahrir.quests.length} trail)`);

  await prisma.museumCurator.createMany({
    data: [
      { museumId: gem.museumId, userId: curator.id },
      { museumId: tahrir.museumId, userId: tahrirCurator.id },
    ],
    skipDuplicates: true,
  });

  await seedDemoActivity([...gem.quests, ...tahrir.quests], visitor.id);
  await seedReports([gem.museumId, tahrir.museumId], curator.id);
  console.log('Done.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
