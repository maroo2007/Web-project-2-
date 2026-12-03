-- 001: core schema for MuseQuest.
-- Entities: museums, users, museum_staff (M:N), artifacts, quests, challenges,
-- challenge_answers, challenge_prerequisites (M:N), progress (M:N), scan_events,
-- badges, user_badges (M:N), refresh_tokens.

CREATE TABLE museums (
  id          SERIAL PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{3,40}$'),
  name        TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  city        TEXT NOT NULL CHECK (char_length(city) BETWEEN 2 AND 80),
  country     TEXT NOT NULL CHECK (char_length(country) BETWEEN 2 AND 80),
  description TEXT NOT NULL DEFAULT '',
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE CHECK (email = lower(email) AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  display_name  TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 40),
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'visitor' CHECK (role IN ('super_admin', 'curator', 'visitor')),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ
);
CREATE INDEX users_role_idx ON users (role);

-- Curators are assigned to one or more museums (many-to-many).
CREATE TABLE museum_staff (
  museum_id   INT NOT NULL REFERENCES museums (id) ON DELETE CASCADE,
  user_id     INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (museum_id, user_id)
);
CREATE INDEX museum_staff_user_idx ON museum_staff (user_id);

CREATE TABLE artifacts (
  id          SERIAL PRIMARY KEY,
  museum_id   INT NOT NULL REFERENCES museums (id) ON DELETE CASCADE,
  code        TEXT NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9-]{3,20}$'),
  name        TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  era         TEXT NOT NULL DEFAULT '',
  gallery     TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  image_url   TEXT,
  created_by  INT REFERENCES users (id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX artifacts_museum_idx ON artifacts (museum_id);

CREATE TABLE quests (
  id           SERIAL PRIMARY KEY,
  museum_id    INT NOT NULL REFERENCES museums (id) ON DELETE CASCADE,
  title        TEXT NOT NULL CHECK (char_length(title) BETWEEN 2 AND 100),
  summary      TEXT NOT NULL DEFAULT '',
  difficulty   TEXT NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX quests_museum_idx ON quests (museum_id, is_published);

CREATE TABLE challenges (
  id          SERIAL PRIMARY KEY,
  quest_id    INT NOT NULL REFERENCES quests (id) ON DELETE CASCADE,
  artifact_id INT NOT NULL REFERENCES artifacts (id) ON DELETE CASCADE,
  position    INT NOT NULL CHECK (position > 0),
  title       TEXT NOT NULL CHECK (char_length(title) BETWEEN 2 AND 100),
  prompt      TEXT NOT NULL CHECK (char_length(prompt) BETWEEN 5 AND 500),
  kind        TEXT NOT NULL CHECK (kind IN ('choice', 'text', 'order')),
  hint        TEXT NOT NULL DEFAULT '',
  points      INT NOT NULL DEFAULT 100 CHECK (points BETWEEN 10 AND 1000),
  UNIQUE (quest_id, position)
);
CREATE INDEX challenges_artifact_idx ON challenges (artifact_id);

CREATE TABLE challenge_answers (
  id           SERIAL PRIMARY KEY,
  challenge_id INT NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
  answer_text  TEXT NOT NULL CHECK (char_length(answer_text) BETWEEN 1 AND 160),
  is_correct   BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order   INT
);
CREATE INDEX challenge_answers_challenge_idx ON challenge_answers (challenge_id);

-- A challenge can require several earlier challenges (self many-to-many).
CREATE TABLE challenge_prerequisites (
  challenge_id          INT NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
  requires_challenge_id INT NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
  PRIMARY KEY (challenge_id, requires_challenge_id),
  CHECK (challenge_id <> requires_challenge_id)
);

-- Visitor progress on each challenge (users x challenges, many-to-many).
CREATE TABLE progress (
  user_id        INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  challenge_id   INT NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
  attempts       INT NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  hints_used     INT NOT NULL DEFAULT 0 CHECK (hints_used >= 0),
  scanned_via    TEXT CHECK (scanned_via IN ('qr', 'code')),
  points_awarded INT NOT NULL DEFAULT 0,
  started_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at   TIMESTAMPTZ,
  PRIMARY KEY (user_id, challenge_id)
);
CREATE INDEX progress_challenge_idx ON progress (challenge_id);
CREATE INDEX progress_completed_idx ON progress (completed_at) WHERE completed_at IS NOT NULL;

CREATE TABLE scan_events (
  id          BIGSERIAL PRIMARY KEY,
  user_id     INT REFERENCES users (id) ON DELETE SET NULL,
  artifact_id INT NOT NULL REFERENCES artifacts (id) ON DELETE CASCADE,
  museum_id   INT NOT NULL REFERENCES museums (id) ON DELETE CASCADE,
  source      TEXT NOT NULL CHECK (source IN ('qr', 'code')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX scan_events_museum_time_idx ON scan_events (museum_id, created_at);
CREATE INDEX scan_events_artifact_idx ON scan_events (artifact_id);

CREATE TABLE badges (
  id          SERIAL PRIMARY KEY,
  code        TEXT NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  description TEXT NOT NULL
);

CREATE TABLE user_badges (
  user_id   INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  badge_id  INT NOT NULL REFERENCES badges (id) ON DELETE CASCADE,
  quest_id  INT REFERENCES quests (id) ON DELETE SET NULL,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, badge_id)
);

-- Refresh tokens are stored hashed and rotated on every use. A reused token
-- revokes its whole family (token theft detection).
CREATE TABLE refresh_tokens (
  id          BIGSERIAL PRIMARY KEY,
  user_id     INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  family_id   UUID NOT NULL,
  token_hash  TEXT NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ,
  replaced_by BIGINT REFERENCES refresh_tokens (id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX refresh_tokens_user_idx ON refresh_tokens (user_id);
CREATE INDEX refresh_tokens_family_idx ON refresh_tokens (family_id);
