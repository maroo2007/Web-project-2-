# MuseQuest: Entity Relationship Diagram

The database is PostgreSQL on Supabase. The schema is created by four migrations, applied in order by `server/src/migrate.js` and recorded in `schema_migrations`:

| Migration | Contents |
|---|---|
| `001_initial_schema.sql` | museums, users, museum_staff, artifacts, quests, challenges, challenge_answers, challenge_prerequisites, progress, scan_events, badges, user_badges, refresh_tokens |
| `002_jobs_reports_notifications.sql` | jobs, reports, notifications, rate_limits |
| `003_reference_badges.sql` | The four badge rows the game logic depends on |
| `004_lock_down_data_api.sql` | Row Level Security enabled on every table, no policies |

One-time database setup (least-privilege role `musequest_app`, the `mq_broadcast` realtime wrapper) is in `server/infra/supabase-setup.sql`.

## 1. Diagram

Many-to-many link tables are marked `M:N link` in their first attribute comment: **museum_staff**, **challenge_prerequisites**, **progress** and **user_badges**.

```mermaid
erDiagram
  MUSEUMS ||--o{ MUSEUM_STAFF : "is staffed by"
  USERS ||--o{ MUSEUM_STAFF : "curates"
  MUSEUMS ||--o{ ARTIFACTS : "holds"
  USERS |o--o{ ARTIFACTS : "created_by"
  MUSEUMS ||--o{ QUESTS : "offers"
  QUESTS ||--o{ CHALLENGES : "has steps"
  ARTIFACTS ||--o{ CHALLENGES : "is the subject of"
  CHALLENGES ||--o{ CHALLENGE_ANSWERS : "has"
  CHALLENGES ||--o{ CHALLENGE_PREREQUISITES : "requires (challenge_id)"
  CHALLENGES ||--o{ CHALLENGE_PREREQUISITES : "is required by (requires_challenge_id)"
  USERS ||--o{ PROGRESS : "makes"
  CHALLENGES ||--o{ PROGRESS : "is attempted in"
  USERS |o--o{ SCAN_EVENTS : "scans"
  ARTIFACTS ||--o{ SCAN_EVENTS : "is scanned in"
  MUSEUMS ||--o{ SCAN_EVENTS : "records"
  USERS ||--o{ USER_BADGES : "earns"
  BADGES ||--o{ USER_BADGES : "is awarded in"
  QUESTS |o--o{ USER_BADGES : "earned on"
  USERS ||--o{ REFRESH_TOKENS : "owns"
  REFRESH_TOKENS |o--o| REFRESH_TOKENS : "replaced_by"
  USERS |o--o{ JOBS : "created_by"
  MUSEUMS ||--o{ REPORTS : "has"
  JOBS |o--o{ REPORTS : "produced"
  USERS ||--o{ NOTIFICATIONS : "receives"

  MUSEUMS {
    int id PK
    text slug UK "^[a-z0-9-]{3,40}$"
    text name "2-120 chars"
    text city "2-80 chars"
    text country "2-80 chars"
    text description
    bool is_active
    timestamptz created_at
  }
  USERS {
    int id PK
    text email UK "lower-case, email pattern"
    text display_name "2-40 chars"
    text password_hash "bcrypt"
    text role "super_admin | curator | visitor"
    bool is_active
    timestamptz created_at
    timestamptz last_login_at
  }
  MUSEUM_STAFF {
    int museum_id PK,FK "M:N link museums x users"
    int user_id PK,FK
    timestamptz assigned_at
  }
  ARTIFACTS {
    int id PK
    int museum_id FK
    text code UK "^[A-Z0-9-]{3,20}$"
    text name "2-120 chars"
    text era
    text gallery
    text description
    text image_url "Vercel Blob URL"
    int created_by FK
    timestamptz created_at
    timestamptz updated_at
  }
  QUESTS {
    int id PK
    int museum_id FK
    text title "2-100 chars"
    text summary
    text difficulty "easy | medium | hard"
    bool is_published
    timestamptz created_at
  }
  CHALLENGES {
    int id PK
    int quest_id FK "UK with position"
    int artifact_id FK
    int position "> 0, UK per quest"
    text title "2-100 chars"
    text prompt "5-500 chars"
    text kind "choice | text | order"
    text hint
    int points "10-1000"
  }
  CHALLENGE_ANSWERS {
    int id PK
    int challenge_id FK
    text answer_text "1-160 chars"
    bool is_correct
    int sort_order "order puzzles only"
  }
  CHALLENGE_PREREQUISITES {
    int challenge_id PK,FK "M:N link challenges x challenges"
    int requires_challenge_id PK,FK "<> challenge_id"
  }
  PROGRESS {
    int user_id PK,FK "M:N link users x challenges"
    int challenge_id PK,FK
    int attempts ">= 0"
    int hints_used ">= 0"
    text scanned_via "qr | code"
    int points_awarded
    timestamptz started_at
    timestamptz completed_at
  }
  SCAN_EVENTS {
    bigint id PK
    int user_id FK
    int artifact_id FK
    int museum_id FK
    text source "qr | code"
    timestamptz created_at
  }
  BADGES {
    int id PK
    text code UK
    text title
    text description
  }
  USER_BADGES {
    int user_id PK,FK "M:N link users x badges"
    int badge_id PK,FK
    int quest_id FK
    timestamptz earned_at
  }
  REFRESH_TOKENS {
    bigint id PK
    int user_id FK
    uuid family_id
    text token_hash UK "SHA-256"
    timestamptz expires_at
    timestamptz revoked_at
    bigint replaced_by FK
    timestamptz created_at
  }
  JOBS {
    bigint id PK
    text type "museum_report | daily_reports"
    jsonb payload
    text status "pending | running | done | failed"
    int attempts
    timestamptz run_after
    text last_error
    int created_by FK
    timestamptz created_at
    timestamptz started_at
    timestamptz finished_at
  }
  REPORTS {
    bigint id PK
    int museum_id FK
    bigint job_id FK
    date period_start
    date period_end ">= period_start"
    jsonb data
    timestamptz generated_at
  }
  NOTIFICATIONS {
    bigint id PK
    int user_id FK
    text type
    text title
    text body
    text link
    timestamptz read_at
    timestamptz created_at
  }
  RATE_LIMITS {
    text key PK "name:user-or-ip"
    int hits
    timestamptz reset_at
  }
  SCHEMA_MIGRATIONS {
    text name PK
    timestamptz applied_at
  }
```

`RATE_LIMITS` and `SCHEMA_MIGRATIONS` have no relationships. `schema_migrations` is created by the migration runner, not by a migration file.

### Cardinalities in words

| Relationship | Cardinality | Through |
|---|---|---|
| Museum and curator | M:N | `museum_staff` |
| Challenge and the challenges it requires | M:N (self) | `challenge_prerequisites` |
| Visitor and challenge | M:N, with attributes (attempts, hints, points, times) | `progress` |
| User and badge | M:N, with the quest it was earned on | `user_badges` |
| Museum to artifacts, quests, reports, scan events | 1:N | `museum_id` FK |
| Quest to challenges | 1:N | `challenges.quest_id` |
| Artifact to challenges | 1:N (one artifact can appear in several quests) | `challenges.artifact_id` |
| Challenge to answers | 1:N | `challenge_answers.challenge_id` |
| User to refresh tokens, notifications | 1:N | `user_id` FK |
| Refresh token to its successor | 1:0..1 | `refresh_tokens.replaced_by` |
| Job to reports | 1:0..N (a report may outlive its job) | `reports.job_id` |

## 2. Entities

Conventions: `SERIAL`/`BIGSERIAL` surrogate keys; every timestamp is `TIMESTAMPTZ` defaulting to `now()`; free-text columns are `TEXT NOT NULL DEFAULT ''` unless stated.

### museums

A museum hosted on the platform.

| Column | Type | Constraints |
|---|---|---|
| id | SERIAL | PK |
| slug | TEXT | NOT NULL, UNIQUE, CHECK `slug ~ '^[a-z0-9-]{3,40}$'` |
| name | TEXT | NOT NULL, CHECK length 2 to 120 |
| city | TEXT | NOT NULL, CHECK length 2 to 80 |
| country | TEXT | NOT NULL, CHECK length 2 to 80 |
| description | TEXT | NOT NULL, default `''` |
| is_active | BOOLEAN | NOT NULL, default TRUE. Hidden museums are excluded from the catalogue and the game. |
| created_at | TIMESTAMPTZ | NOT NULL |

Indexes: PK; unique index on `slug`.

### users

Every account, for all three roles.

| Column | Type | Constraints |
|---|---|---|
| id | SERIAL | PK |
| email | TEXT | NOT NULL, UNIQUE, CHECK `email = lower(email)` and pattern `^[^@\s]+@[^@\s]+\.[^@\s]+$` |
| display_name | TEXT | NOT NULL, CHECK length 2 to 40 |
| password_hash | TEXT | NOT NULL (bcrypt, cost 12) |
| role | TEXT | NOT NULL, default `'visitor'`, CHECK IN (`super_admin`, `curator`, `visitor`) |
| is_active | BOOLEAN | NOT NULL, default TRUE |
| created_at | TIMESTAMPTZ | NOT NULL |
| last_login_at | TIMESTAMPTZ | nullable |

Indexes: PK; unique index on `email`; `users_role_idx (role)`.

### museum_staff (M:N link)

Assigns curators to the museums they manage. Drives `museumAccess` authorisation.

| Column | Type | Constraints |
|---|---|---|
| museum_id | INT | PK part, FK museums ON DELETE CASCADE |
| user_id | INT | PK part, FK users ON DELETE CASCADE |
| assigned_at | TIMESTAMPTZ | NOT NULL |

Indexes: PK `(museum_id, user_id)`; `museum_staff_user_idx (user_id)` for "which museums does this curator manage". The application only assigns users whose role is `curator` and removes the rows when a user leaves that role.

### artifacts

A physical object, identified by the code printed beside it.

| Column | Type | Constraints |
|---|---|---|
| id | SERIAL | PK |
| museum_id | INT | NOT NULL, FK museums ON DELETE CASCADE |
| code | TEXT | NOT NULL, UNIQUE across the platform, CHECK `code ~ '^[A-Z0-9-]{3,20}$'` |
| name | TEXT | NOT NULL, CHECK length 2 to 120 |
| era, gallery, description | TEXT | NOT NULL, default `''` |
| image_url | TEXT | nullable; Vercel Blob URL |
| created_by | INT | FK users ON DELETE SET NULL |
| created_at, updated_at | TIMESTAMPTZ | NOT NULL |

Indexes: PK; unique index on `code` (used by every scan); `artifacts_museum_idx (museum_id)`.

### quests

A trail of steps in one museum.

| Column | Type | Constraints |
|---|---|---|
| id | SERIAL | PK |
| museum_id | INT | NOT NULL, FK museums ON DELETE CASCADE |
| title | TEXT | NOT NULL, CHECK length 2 to 100 |
| summary | TEXT | NOT NULL, default `''` |
| difficulty | TEXT | NOT NULL, default `'medium'`, CHECK IN (`easy`, `medium`, `hard`) |
| is_published | BOOLEAN | NOT NULL, default FALSE |
| created_at | TIMESTAMPTZ | NOT NULL |

Indexes: PK; `quests_museum_idx (museum_id, is_published)` for "published quests of this museum".

### challenges

One step (riddle) of a quest, about one artifact.

| Column | Type | Constraints |
|---|---|---|
| id | SERIAL | PK |
| quest_id | INT | NOT NULL, FK quests ON DELETE CASCADE |
| artifact_id | INT | NOT NULL, FK artifacts ON DELETE CASCADE |
| position | INT | NOT NULL, CHECK `> 0` |
| title | TEXT | NOT NULL, CHECK length 2 to 100 |
| prompt | TEXT | NOT NULL, CHECK length 5 to 500 |
| kind | TEXT | NOT NULL, CHECK IN (`choice`, `text`, `order`) |
| hint | TEXT | NOT NULL, default `''` (empty = no hint) |
| points | INT | NOT NULL, default 100, CHECK 10 to 1000 |

Constraints: UNIQUE `(quest_id, position)`. Indexes: PK; the unique index above (also serves "steps of a quest in order"); `challenges_artifact_idx (artifact_id)` for "which steps does this scanned artifact open". The rule that the artifact belongs to the quest's museum is enforced by the API in a transaction.

### challenge_answers

The options, accepted answers or ordered items of a challenge. Never sent to players.

| Column | Type | Constraints |
|---|---|---|
| id | SERIAL | PK |
| challenge_id | INT | NOT NULL, FK challenges ON DELETE CASCADE |
| answer_text | TEXT | NOT NULL, CHECK length 1 to 160. Stored lower-case for `text` challenges. |
| is_correct | BOOLEAN | NOT NULL, default FALSE. Exactly one TRUE for `choice`; all TRUE for `text` and `order`. |
| sort_order | INT | nullable; 1..n for `order` challenges, NULL otherwise |

Indexes: PK; `challenge_answers_challenge_idx (challenge_id)`.

### challenge_prerequisites (M:N self link)

"Step A opens only after step B is solved". A step can require several steps and be required by several.

| Column | Type | Constraints |
|---|---|---|
| challenge_id | INT | PK part, FK challenges ON DELETE CASCADE |
| requires_challenge_id | INT | PK part, FK challenges ON DELETE CASCADE |

Constraints: CHECK `challenge_id <> requires_challenge_id`. Indexes: PK `(challenge_id, requires_challenge_id)`. The API also requires both steps to be in the same quest.

### progress (M:N link with attributes)

One row per visitor per opened challenge. Created when a scan opens an unlocked step; completed on a correct answer.

| Column | Type | Constraints |
|---|---|---|
| user_id | INT | PK part, FK users ON DELETE CASCADE |
| challenge_id | INT | PK part, FK challenges ON DELETE CASCADE |
| attempts | INT | NOT NULL, default 0, CHECK `>= 0` |
| hints_used | INT | NOT NULL, default 0, CHECK `>= 0` |
| scanned_via | TEXT | CHECK IN (`qr`, `code`); once `qr`, stays `qr` |
| points_awarded | INT | NOT NULL, default 0 |
| started_at | TIMESTAMPTZ | NOT NULL |
| completed_at | TIMESTAMPTZ | nullable; NULL = in progress |

Indexes: PK `(user_id, challenge_id)` (a visitor's own progress); `progress_challenge_idx (challenge_id)` for funnels and activity; partial index `progress_completed_idx (completed_at) WHERE completed_at IS NOT NULL` for leaderboard periods and 30-day totals.

### scan_events

An append-only log of every scan, the source for scan analytics.

| Column | Type | Constraints |
|---|---|---|
| id | BIGSERIAL | PK |
| user_id | INT | FK users ON DELETE SET NULL (history survives account deletion) |
| artifact_id | INT | NOT NULL, FK artifacts ON DELETE CASCADE |
| museum_id | INT | NOT NULL, FK museums ON DELETE CASCADE |
| source | TEXT | NOT NULL, CHECK IN (`qr`, `code`) |
| created_at | TIMESTAMPTZ | NOT NULL |

Indexes: PK; `scan_events_museum_time_idx (museum_id, created_at)` for date-range dashboards and reports; `scan_events_artifact_idx (artifact_id)` for per-artifact counts.

### badges

Reference data, seeded by migration 003: `first_discovery`, `sharp_eye`, `unaided`, `trail_complete`.

| Column | Type | Constraints |
|---|---|---|
| id | SERIAL | PK |
| code | TEXT | NOT NULL, UNIQUE |
| title, description | TEXT | NOT NULL |

### user_badges (M:N link)

| Column | Type | Constraints |
|---|---|---|
| user_id | INT | PK part, FK users ON DELETE CASCADE |
| badge_id | INT | PK part, FK badges ON DELETE CASCADE |
| quest_id | INT | FK quests ON DELETE SET NULL; set for `trail_complete` |
| earned_at | TIMESTAMPTZ | NOT NULL |

Indexes: PK `(user_id, badge_id)`, which also makes each badge earnable once (`INSERT ... ON CONFLICT DO NOTHING`).

### refresh_tokens

Hashed refresh tokens, rotated on every use. A reused token revokes its whole family.

| Column | Type | Constraints |
|---|---|---|
| id | BIGSERIAL | PK |
| user_id | INT | NOT NULL, FK users ON DELETE CASCADE |
| family_id | UUID | NOT NULL; one family per sign-in |
| token_hash | TEXT | NOT NULL, UNIQUE (SHA-256 of the raw token) |
| expires_at | TIMESTAMPTZ | NOT NULL (7 days) |
| revoked_at | TIMESTAMPTZ | nullable |
| replaced_by | BIGINT | FK refresh_tokens ON DELETE SET NULL |
| created_at | TIMESTAMPTZ | NOT NULL |

Indexes: PK; unique index on `token_hash` (lookup on refresh); `refresh_tokens_user_idx (user_id)` (revoke all on role change); `refresh_tokens_family_idx (family_id)` (revoke a family).

### jobs

The background job queue.

| Column | Type | Constraints |
|---|---|---|
| id | BIGSERIAL | PK |
| type | TEXT | NOT NULL, CHECK IN (`museum_report`, `daily_reports`) |
| payload | JSONB | NOT NULL, default `{}`; for reports `{ museumId, from, to, scheduled? }` |
| status | TEXT | NOT NULL, default `'pending'`, CHECK IN (`pending`, `running`, `done`, `failed`) |
| attempts | INT | NOT NULL, default 0 (failed after 3) |
| run_after | TIMESTAMPTZ | NOT NULL, default now(); pushed back 30 s x attempt on failure |
| last_error | TEXT | nullable, max 500 chars written |
| created_by | INT | FK users ON DELETE SET NULL; NULL for scheduled jobs |
| created_at, started_at, finished_at | TIMESTAMPTZ | `created_at` NOT NULL, others nullable |

Indexes: PK; `jobs_pending_idx (status, run_after)` for the worker's claim query (`WHERE status = 'pending' AND run_after <= now() ... FOR UPDATE SKIP LOCKED`).

### reports

A stored engagement report for one museum and date range.

| Column | Type | Constraints |
|---|---|---|
| id | BIGSERIAL | PK |
| museum_id | INT | NOT NULL, FK museums ON DELETE CASCADE |
| job_id | BIGINT | FK jobs ON DELETE SET NULL |
| period_start, period_end | DATE | NOT NULL; CHECK `period_end >= period_start` |
| data | JSONB | NOT NULL: `{ totals: { scans, visitors, solved, hints }, topArtifacts[], hardest[] }` |
| generated_at | TIMESTAMPTZ | NOT NULL |

Indexes: PK; `reports_museum_idx (museum_id, generated_at DESC)` for the newest-first list.

### notifications

In-app notifications (`quest_completed`, `report_ready`).

| Column | Type | Constraints |
|---|---|---|
| id | BIGSERIAL | PK |
| user_id | INT | NOT NULL, FK users ON DELETE CASCADE |
| type, title | TEXT | NOT NULL |
| body | TEXT | NOT NULL, default `''` |
| link | TEXT | nullable; in-app path |
| read_at | TIMESTAMPTZ | nullable; NULL = unread |
| created_at | TIMESTAMPTZ | NOT NULL |

Indexes: PK; `notifications_user_idx (user_id, created_at DESC)` for the bell's newest-first list.

### rate_limits

Fixed-window counters shared by every serverless instance.

| Column | Type | Constraints |
|---|---|---|
| key | TEXT | PK, for example `api:u42`, `auth:ip:203.0.113.5`, `answer:u42` |
| hits | INT | NOT NULL |
| reset_at | TIMESTAMPTZ | NOT NULL |

Updated with a single `INSERT ... ON CONFLICT (key) DO UPDATE` per request.

### schema_migrations

| Column | Type | Constraints |
|---|---|---|
| name | TEXT | PK (migration file name) |
| applied_at | TIMESTAMPTZ | NOT NULL |

## 3. Normalisation

The schema is in third normal form:

- **1NF.** Every column holds one atomic value; repeating groups are separate tables (answers in `challenge_answers`, prerequisites in `challenge_prerequisites`, staff in `museum_staff`, badges in `user_badges`).
- **2NF.** In every table with a composite key (`museum_staff`, `challenge_prerequisites`, `progress`, `user_badges`), each non-key column depends on the whole key. For example, `progress.attempts` belongs to a (user, challenge) pair, not to the user or the challenge alone.
- **3NF.** No non-key column depends on another non-key column. Museum details live only in `museums`, artifact details only in `artifacts`; quests and challenges reference them by key.

Deliberate, documented exceptions:

- `scan_events.museum_id` can be derived from `artifact_id`. It is stored so that date-range analytics filter on one indexed table (`scan_events_museum_time_idx`) instead of joining artifacts on every dashboard query. It is written once, in the same statement as the scan, and both foreign keys cascade.
- `reports.data` is a JSONB snapshot of aggregates at generation time. It is historical output, not a source of truth, so it does not create an update anomaly.
- `progress.points_awarded` records what was awarded under the scoring rules at the moment of solving, which is a fact in its own right and is not recomputed.

## 4. Row Level Security lockdown (migration 004)

Supabase automatically exposes the `public` schema through its Data API (PostgREST) to the `anon` and `authenticated` roles. MuseQuest never uses that API: every read and write goes through the Express backend, which applies validation and role checks. Migration `004_lock_down_data_api.sql` therefore runs `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` on all 18 tables, including `schema_migrations`, and defines **no policies**. With RLS on and no policy, `anon` and `authenticated` can read or change nothing, even with the publishable key that the browser holds for Realtime. The application connects as `musequest_app`, which owns the tables (it creates them through the migrations) and is therefore not subject to RLS, so the API is unaffected.

The browser's Supabase connection is used only for Realtime broadcast channels. Broadcasts are sent by `public.mq_broadcast`, a `SECURITY DEFINER` function whose `EXECUTE` right is revoked from `PUBLIC`, `anon` and `authenticated` and granted only to `musequest_app`.
