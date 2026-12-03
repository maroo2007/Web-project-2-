-- 002: background job queue, generated reports, in-app notifications, rate limiting.

CREATE TABLE jobs (
  id          BIGSERIAL PRIMARY KEY,
  type        TEXT NOT NULL CHECK (type IN ('museum_report', 'daily_reports')),
  payload     JSONB NOT NULL DEFAULT '{}'::jsonb,
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'done', 'failed')),
  attempts    INT NOT NULL DEFAULT 0,
  run_after   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_error  TEXT,
  created_by  INT REFERENCES users (id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at  TIMESTAMPTZ,
  finished_at TIMESTAMPTZ
);
CREATE INDEX jobs_pending_idx ON jobs (status, run_after);

CREATE TABLE reports (
  id           BIGSERIAL PRIMARY KEY,
  museum_id    INT NOT NULL REFERENCES museums (id) ON DELETE CASCADE,
  job_id       BIGINT REFERENCES jobs (id) ON DELETE SET NULL,
  period_start DATE NOT NULL,
  period_end   DATE NOT NULL,
  data         JSONB NOT NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (period_end >= period_start)
);
CREATE INDEX reports_museum_idx ON reports (museum_id, generated_at DESC);

CREATE TABLE notifications (
  id         BIGSERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  type       TEXT NOT NULL,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL DEFAULT '',
  link       TEXT,
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON notifications (user_id, created_at DESC);

-- Fixed-window rate limit counters shared by every serverless instance.
CREATE TABLE rate_limits (
  key      TEXT PRIMARY KEY,
  hits     INT NOT NULL,
  reset_at TIMESTAMPTZ NOT NULL
);
