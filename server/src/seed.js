import bcrypt from 'bcryptjs';
import { db } from './db.js';
import { museums, visitorNames } from './seedData.js';
import { NO_HINT_BONUS, QR_BONUS, QUEST_BONUS } from './routes/play.js';

// Demo accounts, one per role. Override the passwords with env vars when seeding a shared environment.
export const demoAccounts = {
  admin: { email: 'admin@musequest.test', name: 'Platform Admin', role: 'super_admin', password: process.env.SEED_ADMIN_PASSWORD || 'Admin#Quest2026' },
  curator: { email: 'curator@musequest.test', name: 'Yasmin Curator', role: 'curator', password: process.env.SEED_CURATOR_PASSWORD || 'Curator#Quest2026' },
  curatorAswan: { email: 'aswan.curator@musequest.test', name: 'Tarek Aswan', role: 'curator', password: process.env.SEED_CURATOR_PASSWORD || 'Curator#Quest2026' },
  visitor: { email: 'visitor@musequest.test', name: 'Demo Visitor', role: 'visitor', password: process.env.SEED_VISITOR_PASSWORD || 'Visitor#Quest2026' },
};

// Small deterministic PRNG so every seed produces the same demo story.
function prng(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function resetData() {
  await db.exec(`TRUNCATE notifications, reports, jobs, rate_limits, refresh_tokens, user_badges, scan_events, progress,
    challenge_prerequisites, challenge_answers, challenges, quests, artifacts, museum_staff, users, museums RESTART IDENTITY CASCADE`);
}

export async function seed({ activity = true, bcryptCost = 12 } = {}) {
  const ids = { users: {}, museums: {}, artifacts: {}, quests: [] };

  for (const [key, acc] of Object.entries(demoAccounts)) {
    const hash = await bcrypt.hash(acc.password, bcryptCost);
    const row = await db.one(
      'INSERT INTO users (email, display_name, password_hash, role, last_login_at) VALUES ($1, $2, $3, $4, now()) RETURNING id',
      [acc.email, acc.name, hash, acc.role],
    );
    ids.users[key] = row.id;
  }

  for (const m of museums) {
    const museum = await db.one(
      'INSERT INTO museums (slug, name, city, country, description) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [m.slug, m.name, m.city, m.country, m.description],
    );
    ids.museums[m.slug] = museum.id;
    for (const a of m.artifacts) {
      const art = await db.one(
        `INSERT INTO artifacts (museum_id, code, name, era, gallery, description, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [museum.id, a.code, a.name, a.era, a.gallery, a.description, ids.users.curator],
      );
      ids.artifacts[a.code] = art.id;
    }
    for (const q of m.quests) {
      const quest = await db.one(
        'INSERT INTO quests (museum_id, title, summary, difficulty, is_published) VALUES ($1, $2, $3, $4, true) RETURNING id',
        [museum.id, q.title, q.summary, q.difficulty],
      );
      const stepIds = [];
      for (const [i, s] of q.steps.entries()) {
        const ch = await db.one(
          `INSERT INTO challenges (quest_id, artifact_id, position, title, prompt, kind, hint, points)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
          [quest.id, ids.artifacts[s.artifact], i + 1, s.title, s.prompt, s.kind, s.hint, s.points],
        );
        for (const [j, [text, correct]] of s.answers.entries()) {
          await db.query(
            'INSERT INTO challenge_answers (challenge_id, answer_text, is_correct, sort_order) VALUES ($1, $2, $3, $4)',
            [ch.id, text, correct, s.kind === 'order' ? j + 1 : null],
          );
        }
        // Each step requires the one before it, so the trail unlocks in order.
        if (stepIds.length) {
          await db.query('INSERT INTO challenge_prerequisites (challenge_id, requires_challenge_id) VALUES ($1, $2)', [ch.id, stepIds.at(-1)]);
        }
        stepIds.push(ch.id);
      }
      ids.quests.push({ id: quest.id, museumId: museum.id, difficulty: q.difficulty, steps: q.steps.map((s, i) => ({ id: stepIds[i], artifactId: ids.artifacts[s.artifact], points: s.points })) });
    }
  }

  await db.query('INSERT INTO museum_staff (museum_id, user_id) VALUES ($1, $3), ($2, $3), ($4, $5)', [
    ids.museums['nile-valley'],
    ids.museums['pharos-maritime'],
    ids.users.curator,
    ids.museums['nubian-heritage'],
    ids.users.curatorAswan,
  ]);

  if (activity) await seedActivity(ids, bcryptCost);
  return ids;
}

// Thirty demo visitors with a month of believable scans and solves, so the
// dashboards and leaderboard have something real to show.
async function seedActivity(ids, bcryptCost) {
  const rand = prng(20261203);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const sharedHash = await bcrypt.hash(`not-a-login-${Date.now()}`, bcryptCost);
  const badgeIds = Object.fromEntries((await db.many('SELECT id, code FROM badges')).map((b) => [b.code, b.id]));
  const now = Date.now();

  for (const [n, name] of visitorNames.entries()) {
    const email = `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@visitors.musequest.test`;
    const joined = now - (5 + Math.floor(rand() * 40)) * 86400000;
    const user = await db.one(
      'INSERT INTO users (email, display_name, password_hash, role, created_at) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [email, name, sharedHash, 'visitor', new Date(joined)],
    );
    const questCount = 1 + Math.floor(rand() * 2);
    const chosen = new Set();
    while (chosen.size < questCount) chosen.add(pick(ids.quests));
    let firstSolve = true;

    for (const quest of chosen) {
      // Most visitors make it partway; about a third finish.
      const reach = rand() < 0.35 ? quest.steps.length : Math.floor(rand() * (quest.steps.length + 1));
      let t = Math.max(joined, now - Math.floor(rand() * 28) * 86400000) + Math.floor(rand() * 8) * 3600000;
      for (const [i, step] of quest.steps.entries()) {
        if (i > reach) break;
        const via = rand() < 0.7 ? 'qr' : 'code';
        await db.query('INSERT INTO scan_events (user_id, artifact_id, museum_id, source, created_at) VALUES ($1, $2, $3, $4, $5)', [
          user.id, step.artifactId, quest.museumId, via, new Date(t),
        ]);
        const solved = i < reach || (i === reach && reach === quest.steps.length);
        const hints = rand() < 0.3 ? 1 : 0;
        const attempts = solved ? 1 + Math.floor(rand() * 3) : Math.floor(rand() * 3);
        const last = solved && i === quest.steps.length - 1;
        const points = solved ? step.points + (hints ? 0 : NO_HINT_BONUS) + (via === 'qr' ? QR_BONUS : 0) + (last ? QUEST_BONUS : 0) : 0;
        await db.query(
          `INSERT INTO progress (user_id, challenge_id, attempts, hints_used, scanned_via, points_awarded, started_at, completed_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [user.id, step.id, attempts, hints, via, points, new Date(t), solved ? new Date(t + 4 * 60000) : null],
        );
        if (solved && firstSolve) {
          await db.query('INSERT INTO user_badges (user_id, badge_id, earned_at) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [user.id, badgeIds.first_discovery, new Date(t)]);
          firstSolve = false;
        }
        if (solved && via === 'qr') {
          await db.query('INSERT INTO user_badges (user_id, badge_id, earned_at) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [user.id, badgeIds.sharp_eye, new Date(t)]);
        }
        if (last) {
          await db.query('INSERT INTO user_badges (user_id, badge_id, quest_id, earned_at) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING', [user.id, badgeIds.trail_complete, quest.id, new Date(t)]);
        }
        t += (6 + Math.floor(rand() * 20)) * 60000;
      }
    }
    if (n % 6 === 0) {
      await db.query('INSERT INTO notifications (user_id, type, title, body, link) SELECT $1, $2, $3, $4, $5', [
        ids.users.curator, 'quest_completed', `${name} finished a quest`, '', '/dashboard',
      ]);
    }
  }
}
