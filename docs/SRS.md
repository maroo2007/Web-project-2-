# MuseQuest: Software Requirements Specification

| | |
|---|---|
| Product | MuseQuest, a gamified museum engagement and analytics platform |
| Course | Web Engineering, Level 3 capstone |
| Team | Marwan, Sherif, Haneen, Salma |
| Version | 1.0 |
| Live URL | https://musequest.vercel.app |
| API reference | [`openapi.yaml`](./openapi.yaml) |
| Data model | [`ERD.md`](./ERD.md) |
| Screens | [`wireframes.md`](./wireframes.md) |

The structure follows IEEE 830 (introduction, overall description, specific requirements), shortened for a course project.

---

## 1. Introduction

### 1.1 Purpose

This document specifies what MuseQuest does and the qualities it must have. It is written for the team, the course assessors and anyone who maintains the system. Every requirement is numbered, names the role it serves and states an acceptance criterion that can be checked against the running application or the automated tests.

### 1.2 Scope

MuseQuest turns a museum visit into a trail of riddles. A visitor scans the code beside an artifact with a phone, solves a riddle about that object, and the next step of the trail unlocks. Curators build the trails from their museum's artifacts and read analytics on which exhibits draw people and where visitors get stuck. A super admin runs the platform, which hosts many museums.

In scope:

- A React single-page application (public landing journey, visitor game, curator dashboard, admin screens).
- A versioned REST API (`/api/v1`) on Node.js/Express, deployed as a Vercel serverless function.
- A PostgreSQL database on Supabase.
- Three advanced workflows: real-time updates over WebSockets, a background job queue with a scheduled daily run, and cloud image uploads.

Out of scope: payments and ticketing, native mobile apps, email delivery, password reset by email, multilingual content, offline play.

### 1.3 Definitions and abbreviations

| Term | Meaning |
|---|---|
| Artifact | A physical object in a museum, identified by a unique printed code such as `NVM-001`. |
| Quest (trail) | An ordered set of steps in one museum. Draft until published. |
| Challenge (step, riddle) | One step of a quest, tied to one artifact. Kinds: `choice`, `text`, `order`. |
| Prerequisite | A step that must be solved before another step opens. |
| Scan | Opening an artifact by camera QR (`qr`) or by typing its code (`code`). |
| Progress | A visitor's state on one challenge: attempts, hints used, how it was opened, points, completion time. |
| Badge | An achievement: `first_discovery`, `sharp_eye`, `unaided`, `trail_complete`. |
| Job | A row in the background queue: `museum_report` or `daily_reports`. |
| Broadcast | A real-time message on a Supabase Realtime topic (`leaderboard`, `museum:<id>`). |
| RBAC | Role-based access control. |
| JWT | JSON Web Token (HS256-signed access token). |
| RLS | Row Level Security (PostgreSQL). |
| WCAG | Web Content Accessibility Guidelines. |

### 1.4 References

- Course specification for the Level 3 Web Engineering capstone (sections 2.1 to 2.5).
- `PRODUCT.md` (product context and principles).
- IEEE Std 830-1998, Recommended Practice for Software Requirements Specifications.
- WCAG 2.1, W3C Recommendation.
- OpenAPI Specification 3.1.

---

## 2. Overall description

### 2.1 Product perspective

```mermaid
flowchart LR
  subgraph Browser
    SPA[React SPA<br/>Vite, React Router,<br/>TanStack Query, three.js]
  end
  subgraph Vercel
    STATIC[Static assets<br/>client/dist]
    FN[Serverless function<br/>api/index.js -> Express app]
    CRON[Vercel Cron<br/>0 5 * * *]
    BLOB[(Vercel Blob<br/>artifact photos)]
  end
  subgraph Supabase
    PG[(PostgreSQL)]
    RT[Realtime<br/>broadcast channels]
  end
  SPA -- HTTPS, cookies --> FN
  SPA -- loads --> STATIC
  SPA -- WebSocket subscribe --> RT
  SPA -- img src --> BLOB
  FN -- SQL, pooled --> PG
  FN -- put --> BLOB
  PG -- realtime.send via mq_broadcast --> RT
  CRON -- GET /api/v1/jobs/cron + Bearer secret --> FN
```

The browser talks only to the MuseQuest API for data. The WebSocket connection to Supabase Realtime carries change signals, never private data; on a signal the client refetches through the authenticated REST API.

### 2.2 Stakeholders

| Stakeholder | Interest |
|---|---|
| Visitors | An engaging, fair game that works on a phone in a gallery. |
| Curators (museum staff) | Easy authoring, printable QR codes, analytics that point to decisions. |
| Super admin (platform operator) | Onboarding museums and staff, platform health. |
| Course assessors | Evidence that each specification item is met. |
| Development team | A maintainable, tested, documented codebase. |

### 2.3 User classes and roles

Roles are stored in `users.role` and enforced on the server by `authorize(...)` (`server/src/middleware/auth.js`). The client guards (`client/src/auth/ProtectedRoute.jsx`) only shape navigation.

| Role | How the account is created | Can do | Home route |
|---|---|---|---|
| `visitor` | Self-registration (`POST /auth/register`) | Play quests, earn badges, appear on the leaderboard, browse museums. | `/play` |
| `curator` | Created by a super admin and assigned to one or more museums (`museum_staff`) | Everything a visitor can, plus manage artifacts, quests, analytics and reports **for assigned museums only**. | `/dashboard` |
| `super_admin` | Created by a super admin (or the seed) | Everything, for every museum, plus museums, staff assignment, users and the platform overview. | `/admin` |

Anonymous users can see the landing journey, the museum directory, museum pages and the leaderboard.

### 2.4 Operating environment

- Clients: current Chrome, Edge, Firefox and Safari on desktop and mobile. Viewports 1440 px, 768 px and 375 px wide. The camera scanner needs `getUserMedia`; typing the code works without it. The 3D landing needs WebGL and falls back to a static background without it.
- Server: Node.js 20 or newer; Vercel serverless function with a 30 s maximum duration.
- Database: PostgreSQL on Supabase, reached through the transaction pooler (port 6543) with a dedicated least-privilege role `musequest_app`.

### 2.5 Design and implementation constraints

| ID | Constraint |
|---|---|
| C-1 | Front end: React 19 with Vite, React Router 7, TanStack Query, three.js via react-three-fiber, Recharts. |
| C-2 | Back end: Node.js with Express 4, zod validation, `pg` driver. All SQL is parameterised (`$1` placeholders). |
| C-3 | Database: PostgreSQL (Supabase, managed). Schema changes only through numbered migrations in `server/migrations/`. |
| C-4 | Hosting: Vercel (static SPA + one serverless function for `/api/*`); Vercel Cron for the schedule; Vercel Blob for files. |
| C-5 | Serverless means no in-memory state survives between requests: rate-limit counters and the job queue live in Postgres. |
| C-6 | Secrets only in environment variables (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `DATABASE_URL`, `CRON_SECRET`, `BLOB_READ_WRITE_TOKEN`, `CORS_ORIGINS`, `REALTIME_ENABLED`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`). |
| C-7 | Every change reaches `main` through a pull request; CI must pass (tests, build, dependency audit). |

### 2.6 Assumptions and dependencies

- **Demo museums are fictional.** Nile Valley Museum (Giza), Pharos Maritime Museum (Alexandria) and Nubian Heritage House (Aswan) do not exist. The landing page and directory label them as demo content, and all visitor activity and scores in the demo are synthetic.
- **Riddle facts are real.** Seed riddles use well-established Egyptian history (Ramesses II, Tutankhamun, the Rosetta Stone, Abu Simbel, the Narmer Palette, the Pharos of Alexandria, the Kushite 25th Dynasty).
- Each artifact on a trail has its printed QR code and code text displayed beside it.
- Visitors have a phone with a browser and some connectivity; a camera is optional.
- Date ranges in analytics and reports are calendar dates evaluated in the database time zone (UTC on Supabase). The daily run at 05:00 UTC reports on the previous UTC day.
- Supabase Realtime and Vercel Blob are available. If Realtime is disabled (`REALTIME_ENABLED` not `true`) the app still works with periodic refetching.

---

## 3. Functional requirements

Each requirement lists the role(s) it serves and an acceptance criterion (AC). "Staff" means curator or super admin; a curator is always limited to museums they are assigned to.

### 3.1 Accounts and sessions

| ID | Requirement | Role | Acceptance criterion |
|---|---|---|---|
| FR-1 | A person can create a visitor account with display name (2 to 40 chars), email and password (8 to 72 chars with a letter and a number). | Anonymous | `POST /auth/register` with valid data answers `201`, the user has role `visitor`, session cookies are set and the browser lands on `/play`. A duplicate email answers `409`. Invalid fields answer `400` with `details.fields`, and the form shows the same messages live while typing. |
| FR-2 | Any user can sign in with email and password. | All | Valid credentials answer `200` and route the user to their home (`/play`, `/dashboard`, `/admin`) or to the page they were redirected from. Unknown email and wrong password give the same `401` message. A deactivated account gets `401`. |
| FR-3 | Sessions stay alive without re-entering the password, and stolen refresh tokens are detected. | All | Access token expires after 15 min; the client silently calls `POST /auth/refresh` on a `401` and retries once. A refresh token works once; presenting a used one answers `401` and revokes its family. |
| FR-4 | A user can sign out. | All | `POST /auth/logout` answers `204`, clears `mq_access`, `mq_refresh`, `mq_session` and revokes the refresh family; the UI returns to `/`. |
| FR-5 | The client can read the current session. | All | `GET /auth/me` returns `{ user: null }` for anonymous visitors, the user otherwise; for curators it includes their assigned museums. |
| FR-6 | Pages are guarded by role. | All | An anonymous user opening `/play/*`, `/dashboard/*` or `/admin/*` is sent to `/login` and returned afterwards; a signed-in user without the role is sent to their own home. The API answers `401`/`403` regardless of the client. |

### 3.2 Public catalogue and landing

| ID | Requirement | Role | Acceptance criterion |
|---|---|---|---|
| FR-7 | The landing page is a scroll-driven 3D journey with six sections: Begin, How it works, Live leaderboard, Museums, For museums, Start. | Anonymous, all | Section dots show and jump to the current section; deep links such as `/#live` land on the section; a loader shows progress and gives way after at most 4 s; without WebGL a static background is shown; with `prefers-reduced-motion` animations are disabled. |
| FR-8 | Anyone can browse a museum directory with text search (name or city), city filter and pagination. | Anonymous, all | `/museums` shows 9 museums per page; changing a filter resets to page 1; the API returns `{ data, pagination }`; no results shows an empty state. |
| FR-9 | Anyone can open a museum page listing its published quests (title, summary, steps, difficulty) and its top 5 explorers. | Anonymous, all | `/museums/:slug` renders the museum; an unknown or hidden museum shows "Museum not found" (`404`). Anonymous users see "Sign up to play", signed-in users "Open quest". |
| FR-10 | Anyone can see a leaderboard for today, this week or all time, globally or per museum. | Anonymous, all | `GET /leaderboard` returns ranked visitors with display names only (never emails); only active visitors count. |

### 3.3 Visitor game

| ID | Requirement | Role | Acceptance criterion |
|---|---|---|---|
| FR-11 | A player can scan an artifact with the camera or type its code. | Signed-in | `/play/scan` offers "Start camera" and a code field validated live against `^[A-Z0-9-]{3,20}$`. Opening a printed QR URL `/play/scan?code=NVM-001` counts as a `qr` scan. An unknown code shows "That code is not part of any MuseQuest trail." |
| FR-12 | Scanning records the visit and opens every unlocked step about that artifact. | Signed-in | `POST /play/scan` inserts a `scan_events` row, creates `progress` for each `open` challenge, and returns the artifact and each challenge's status (`open`, `done`, `locked`). If exactly one challenge exists and it is open, the client goes straight to it. |
| FR-13 | A riddle can only be opened at the artifact, in order. | Signed-in | `GET /play/challenges/:id` answers `403` if a prerequisite is unsolved or the artifact was not scanned by this player. |
| FR-14 | Answers never leave the server. | Signed-in | The play API returns shuffled options with ids only; correctness is decided by `isCorrect()` on the server. Only staff can read answers (`GET /quests/:id/challenges`). |
| FR-15 | A player can answer a multiple-choice, typed or ordering riddle. | Signed-in | `POST /play/challenges/:id/answer` accepts an option id, a string (compared trimmed, lower-cased, spaces collapsed) or an ordered id list. A wrong answer returns `correct: false` and increments attempts; answers are limited to 30 per minute. |
| FR-16 | Scoring rewards looking at the object. | Signed-in | A correct answer awards the step's points (10 to 1000) + 25 if no hint was used + 25 if opened by QR; finishing the quest adds 150. The response includes the breakdown and the UI shows it. |
| FR-17 | A player can use a hint at the cost of the no-hint bonus. | Signed-in | `POST /play/challenges/:id/hint` returns the hint and `bonusLost: 25`; `hints_used` increments; the button reads "Use a hint (−25 bonus)". |
| FR-18 | Players earn badges. | Signed-in | `first_discovery` on the first solve, `sharp_eye` on a solve after a QR scan, `unaided` on a hard-quest solve without a hint, `trail_complete` on finishing a quest. Each badge is awarded once (`user_badges` primary key). |
| FR-19 | A player sees the quest trail with locked steps hidden. | Signed-in | `/play/quests/:id` lists steps; locked steps show only "Step n, hidden until you solve the step before it"; open steps show the artifact and gallery and a "Find it and scan" action. |
| FR-20 | A player who finishes a trail can download a certificate. | Signed-in | On a completed quest the trail page draws a certificate (name, quest, museum, points, date) on a canvas and downloads it as a PNG. |
| FR-21 | A player has a home page with points, rank, solved count, started quests and badges. | Signed-in | `/play` shows the data from `GET /play/me`; with no quests started, it links to the museum directory. |
| FR-22 | After a correct answer the player is told where to go next. | Signed-in | The response's `next` names the next open step's artifact and gallery; the UI offers "Scan the next artifact". |

### 3.4 Curator: artifacts and quests

| ID | Requirement | Role | Acceptance criterion |
|---|---|---|---|
| FR-23 | Staff with several museums can switch between them. | Staff | The staff header shows a museum selector when more than one museum is available; the choice is remembered in `localStorage`. A curator with no museum sees "No museum assigned yet". |
| FR-24 | Staff can list artifacts with search, gallery and era filters, sort (code, name, most scanned) and pagination. | Staff | `GET /museums/:museumId/artifacts` returns `{ data, pagination, facets }`; a curator not on the museum's staff gets `403`. |
| FR-25 | Staff can create, edit and delete artifacts. | Staff | Code (unique, 3 to 20 of `A-Z0-9-`), name (2 to 120), era, gallery, description (max 1500) are validated on both sides; a duplicate code answers `409`; delete asks for confirmation and cascades to its riddles and scans. |
| FR-26 | Staff can upload a photo for an artifact to cloud storage. | Staff | `POST /artifacts/:id/image` (multipart `image`) accepts JPEG, PNG or WebP by file signature up to 4 MB, stores it in Vercel Blob and returns the new `imageUrl`; larger files get `413`, other types `400`. |
| FR-27 | Staff can show and print QR codes. | Staff | Each artifact has a QR toggle that renders a QR encoding `<origin>/play/scan?code=<CODE>`; "Print QR sheet" prints one labelled QR per artifact on the page, three per row. |
| FR-28 | Staff can create quests as drafts and publish or unpublish them. | Staff | New quests start unpublished; "Publish" is disabled until the quest has a step; only published quests of active museums are visible to players. |
| FR-29 | Staff can add, edit and delete steps with artifact, position, title, riddle, answer type, hint, points, answers and prerequisites. | Staff | `choice` needs 2+ options and exactly one correct; `order` needs 3+ items in the correct order; `text` takes one or more accepted answers. The artifact must belong to the quest's museum; prerequisites must be steps of the same quest; positions are unique per quest (`409`). |
| FR-30 | Deleting a quest or step removes its dependent data. | Staff | Confirmation dialog first; challenges, answers, prerequisites and progress cascade. |

### 3.5 Curator: analytics, reports and notifications

| ID | Requirement | Role | Acceptance criterion |
|---|---|---|---|
| FR-31 | Staff see an overview for a date range (default last 14 days): scans, visitors, riddles solved, hint rate; scans and solves per day; most scanned artifacts; a per-step funnel, optionally for one quest. | Staff | `GET /dashboard/museums/:museumId/stats` returns `{ range, totals, daily, byArtifact, funnel }`; `to` before `from` shows an inline error and no request is sent; the funnel also has a screen-reader table. |
| FR-32 | Staff see a live activity feed. | Staff | Scans, solves, finished quests and finished reports in the museum appear in "Live now" within seconds without refreshing, and the numbers refetch. |
| FR-33 | Staff can browse visitor activity with combinable filters, sorting and pagination. | Staff | `/dashboard/activity` filters by visitor name, quest, status (solved, in progress), opened by (QR, typed), from and to dates; sorts by most recent, attempts or points; 15 rows per page; "Clear n filters" resets them. |
| FR-34 | Staff can request a report for any date range; it is generated in the background. | Staff | `POST /museums/:museumId/reports` answers `202` with a job id at once; the page shows "n reports generating…" and the report appears when ready (live push, with 4 s polling as a fallback). |
| FR-35 | A report for the previous day is generated for every active museum every morning. | System | Vercel Cron calls `GET /jobs/cron` at 05:00 UTC; one `museum_report` job per active museum is queued and processed. |
| FR-36 | Reports show totals (scans, visitors, solved, hints used), the 5 most scanned artifacts and the 3 hardest riddles. | Staff | The reports list is paginated (5 per page) and newest first. |
| FR-37 | Curators are notified when a visitor finishes one of their quests and when a report is ready. | Curator | `notifications` rows are created for every curator on the museum's staff; the bell shows the unread count (9+ above nine), lists the last 30, links to the target page and offers "Mark all read". |

### 3.6 Super admin

| ID | Requirement | Role | Acceptance criterion |
|---|---|---|---|
| FR-38 | The super admin sees a platform overview. | Super admin | `/admin` shows active museums, visitors, curators, scans and solves (last 30 days), new accounts per day (30 days), scans by museum and the 10 latest background jobs with status, attempts and errors. |
| FR-39 | The super admin manages museums. | Super admin | Create, edit (name, slug, city, country, description, visible to visitors) and delete with confirmation; slug unique and `^[a-z0-9-]{3,40}$`; hidden museums are excluded from the public catalogue and the game. |
| FR-40 | The super admin assigns curators to museums. | Super admin | Each museum card lists its staff with "Remove" and an "Add a curator…" selector; only users with role `curator` can be assigned (`400` otherwise). |
| FR-41 | The super admin manages users. | Super admin | `/admin/users` lists users with search (name or email), role and status filters, sort (newest, name, last sign-in) and pagination (12 per page). Role changes ask for confirmation. |
| FR-42 | The super admin creates staff accounts. | Super admin | "New staff account" creates a curator or super admin with a temporary password and, for curators, selected museums, in one transaction. |
| FR-43 | Role changes and deactivation take effect immediately. | Super admin | `PATCH /users/:id` revokes all the user's refresh tokens; leaving the curator role removes museum assignments; the admin cannot demote or deactivate their own account (`400`, controls disabled in the UI). |

### 3.7 Operations

| ID | Requirement | Role | Acceptance criterion |
|---|---|---|---|
| FR-44 | The API exposes a health check. | System | `GET /api/health` and `GET /api/v1/health` answer `200 { status: "ok", database: "up", latencyMs, version, time }`, or `503` with `database: "down"`. The CI smoke job polls it after each production deployment. |
| FR-45 | Errors have one shape. | All | Every error is `{ error: { code, message, details? } }` with the matching status; unknown `/api` routes answer `404 NOT_FOUND`; unexpected errors answer `500 INTERNAL` without internals. |

---

## 4. Non-functional requirements

### 4.1 Security

| ID | Requirement | Verification |
|---|---|---|
| NFR-S1 | Passwords hashed with bcrypt, cost 12, per-password salt; never returned or logged. | `server/src/routes/auth.js`, `users.js` |
| NFR-S2 | Access tokens are HS256 JWTs (15 min) in an HttpOnly, SameSite=Strict, Secure (production) cookie scoped to `/api`; refresh tokens are random 48-byte values stored as SHA-256 hashes, valid 7 days, rotated on every use with reuse detection by token family. | `server/src/services/tokens.js` |
| NFR-S3 | Authorisation is enforced on the server for every protected route by role (`authorize`) and by museum membership (`museumAccess`, `assertMuseumAccess`). | `server/tests/rbac.test.js` |
| NFR-S4 | All input is validated with zod schemas (types, lengths, patterns, enums); unknown fields are dropped. | `server/src/middleware/validate.js` |
| NFR-S5 | SQL injection is prevented: every query is parameterised; dynamic `ORDER BY` uses whitelisted maps only. | `server/src/lib/pagination.js`, routes |
| NFR-S6 | Stored XSS is prevented: HTML is stripped from every incoming string (except passwords); React escapes output. | `server/src/middleware/sanitize.js` |
| NFR-S7 | CSRF: SameSite=Strict cookies plus an `Origin` check on state-changing requests (`403 CSRF`). CORS allows only configured origins with credentials. | `server/src/app.js` |
| NFR-S8 | Security headers: helmet on the API; CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy and Permissions-Policy (camera self only) on every response. | `vercel.json` |
| NFR-S9 | Rate limiting shared across instances: 120 req/min per user or IP on the API, 10/min per IP on register, login and refresh, 30/min per user on answers; `429` with `Retry-After`. | `server/src/middleware/rateLimit.js` |
| NFR-S10 | Uploads are limited to 4 MB, one file, and checked by magic bytes (JPEG, PNG, WebP). JSON bodies are limited to 100 kB. | `server/src/services/storage.js` |
| NFR-S11 | Account enumeration is prevented by identical login error messages. | `auth.test.js` |
| NFR-S12 | The database is reached with a least-privilege role; the Supabase Data API is locked out with RLS enabled and no policies (migration 004). | `server/infra/supabase-setup.sql`, `server/migrations/004_lock_down_data_api.sql` |
| NFR-S13 | Real-time broadcasts carry no private data, only the topic, event name and timestamp. | `server/src/services/realtime.js` |
| NFR-S14 | No secret is committed; configuration comes from environment variables, and production refuses to start without the JWT secrets. | `server/src/config.js` |

### 4.2 Performance

| ID | Requirement |
|---|---|
| NFR-P1 | Every route is lazy-loaded; the 3D scene, QR scanner (`html5-qrcode`), QR generator (`qrcode`) and Supabase client are loaded only when needed. |
| NFR-P2 | The landing content becomes usable after fonts and scene load, and never later than 4 s, even if the 3D scene has not finished. |
| NFR-P3 | Lists are paginated on the server (page size 1 to 100, default 20); search inputs are debounced (300 ms). |
| NFR-P4 | Queries that drive the dashboards and the game are backed by indexes (see `ERD.md`); counts and aggregates are computed in SQL, not in JavaScript. |
| NFR-P5 | Hashed static assets are cached for one year (`Cache-Control: public, max-age=31536000, immutable`). |
| NFR-P6 | Report generation never blocks a request: the API answers `202` and work continues after the response. |

### 4.3 Accessibility (WCAG 2.1 AA)

| ID | Requirement |
|---|---|
| NFR-A1 | Text and interactive elements meet AA contrast (4.5:1 for body text, 3:1 for large text and UI components) on the dark theme. |
| NFR-A2 | Everything is operable by keyboard with a visible focus indicator; a "Skip to content" link is the first focusable element on every page. |
| NFR-A3 | Landmarks (`header`, `nav`, `main`), one `h1` per page and a logical heading order. |
| NFR-A4 | Every form control has a label; errors are announced (`role="alert"`), linked with `aria-describedby` and flagged with `aria-invalid`; validation runs while typing, not only on submit. |
| NFR-A5 | Dynamic content (leaderboard, live feed, scan results, report status) uses `aria-live` regions. |
| NFR-A6 | Charts have text alternatives (the funnel has a visually hidden data table; KPIs are a definition list). |
| NFR-A7 | Motion respects `prefers-reduced-motion`; the 3D journey has a static fallback. |
| NFR-A8 | The game never depends on the camera: typing the code is always available. |
| NFR-A9 | Icons are decorative (`aria-hidden`) or have a text label; toggles expose `aria-pressed` or `aria-expanded`. |

### 4.4 Responsiveness

| ID | Requirement |
|---|---|
| NFR-R1 | Every screen works at 1440 px, 768 px and 375 px wide with no horizontal scrolling of the page (wide data tables scroll inside their own container). |
| NFR-R2 | Below 900 px the top navigation collapses behind a "Menu" button; the scan page and museum page stack into one column. |
| NFR-R3 | Below 1024 px the dashboard grid goes from three to two columns, below 600 px to one; filter fields take the full width. |
| NFR-R4 | On phones, hero buttons are full width, section-dot labels are hidden and touch targets stay at least 22 px (section dots); buttons are at least 44 px tall (36 px for the small variant) and riddle answer options 52 px. |

### 4.5 Reliability and availability

| ID | Requirement |
|---|---|
| NFR-REL1 | Jobs are claimed with `FOR UPDATE SKIP LOCKED` so two workers never run the same job; a failed job is retried after 30 s x attempt and marked `failed` after 3 attempts, with the error recorded. |
| NFR-REL2 | A failed real-time broadcast never fails the request that caused it; clients also refetch periodically (leaderboard 60 s, notifications 120 s, pending reports 4 s). |
| NFR-REL3 | Multi-row writes (staff account with museums, challenge with answers and prerequisites, role change with session revocation, refresh-token rotation) run in transactions. |
| NFR-REL4 | Database constraint violations become `400` or `409`, never `500`. |
| NFR-REL5 | Production is checked after every deployment by the CI smoke job against `/api/health`. |

### 4.6 Maintainability

| ID | Requirement |
|---|---|
| NFR-M1 | One router per resource, shared middleware (auth, validation, sanitising, rate limiting, errors) and services (tokens, jobs, realtime, storage, notifications). |
| NFR-M2 | Versioned API under `/api/v1`, documented in `docs/openapi.yaml`. |
| NFR-M3 | Schema evolves only through numbered SQL migrations recorded in `schema_migrations`; migrations run on every Vercel build. |
| NFR-M4 | Automated tests: 33 API integration tests on in-memory Postgres (PGlite) and 13 React component tests; CI runs them, the production build and `npm audit` on every pull request and push to `main`. |
| NFR-M5 | Git workflow: feature branches (`feature/backend-api`, `feature/frontend`, `feature/devops`), conventional commit messages, merge to `main` through reviewed pull requests. |

---

## 5. Advanced workflows

### 5.1 Real-time updates over WebSockets (Supabase Realtime broadcast)

The API publishes a broadcast from Postgres with `public.mq_broadcast(payload, event, topic)`, a `SECURITY DEFINER` wrapper around `realtime.send()` so the app role needs no rights on the `realtime` schema. Browsers subscribe with `@supabase/supabase-js` (`useLiveTopic` in `client/src/lib/realtime.js`). Messages say only what changed and where; the client then refetches through the REST API, so role checks still decide what each person sees.

| Topic | Event | Sent when | Listener |
|---|---|---|---|
| `leaderboard` | `score` | A challenge is solved | Leaderboard component (landing, museum page): refetch and gold flash |
| `museum:<id>` | `scan` | A player scans an artifact of the museum | Curator overview live feed and stats |
| `museum:<id>` | `challenge_solved` | A player solves a step | Curator overview |
| `museum:<id>` | `quest_completed` | A player finishes a quest | Curator overview, notification bell |
| `museum:<id>` | `report_ready` | A report row is stored | Reports page, overview feed, notification bell |

```mermaid
sequenceDiagram
  participant V as Visitor browser
  participant API as Express API (Vercel)
  participant DB as Postgres
  participant RT as Supabase Realtime
  participant C as Curator browser
  C->>RT: subscribe museum:1 (WebSocket)
  V->>API: POST /play/challenges/12/answer
  API->>DB: check answer, update progress, award badges
  API->>DB: SELECT mq_broadcast('{...}', 'challenge_solved', 'museum:1')
  DB->>RT: realtime.send
  RT-->>C: broadcast challenge_solved
  API-->>V: 200 { correct, pointsGained, breakdown, ... }
  C->>API: GET /dashboard/museums/1/stats
  API-->>C: fresh totals
```

### 5.2 Background job queue and daily reports (Vercel Cron)

The `jobs` table is the queue. Producers insert a row and return; the worker (`processJobs` in `server/src/services/jobs.js`) claims rows with `FOR UPDATE SKIP LOCKED`, runs the handler, and records `done` or retries with back-off up to 3 attempts.

```mermaid
sequenceDiagram
  participant C as Curator browser
  participant API as Express API
  participant DB as Postgres (jobs, reports)
  participant CR as Vercel Cron
  C->>API: POST /museums/1/reports { from, to }
  API->>DB: INSERT jobs (museum_report, pending)
  API-->>C: 202 { job: { id, status: pending } }
  Note over API: waitUntil(processJobs({ limit: 5 })) runs after the response
  API->>DB: claim job (FOR UPDATE SKIP LOCKED), aggregate, INSERT reports
  API->>DB: INSERT notifications for museum staff, broadcast report_ready
  CR->>API: GET /api/v1/jobs/cron (Bearer CRON_SECRET), daily 05:00 UTC
  API->>DB: enqueue daily_reports, then process up to 50 jobs
  Note over DB: daily_reports enqueues one museum_report per active museum for yesterday
```

### 5.3 Cloud image uploads (Vercel Blob)

```mermaid
sequenceDiagram
  participant C as Curator browser
  participant API as Express API (multer, memory, 4 MB)
  participant B as Vercel Blob
  participant DB as Postgres
  C->>API: POST /artifacts/7/image (multipart "image")
  API->>API: role + museum check, size limit, magic-byte check
  API->>B: put museums/1/artifacts/7-<random>.webp (public)
  B-->>API: CDN URL
  API->>DB: UPDATE artifacts SET image_url, updated_at
  API-->>C: 201 { artifact: { imageUrl, ... } }
```

Without `BLOB_READ_WRITE_TOKEN` (local development and tests) the same code path writes to `server/uploads` and serves `/uploads/...`, so the flow can be exercised end to end. The CSP allows images from `*.public.blob.vercel-storage.com`.

---

## 6. External interface requirements

- **User interface:** see [`wireframes.md`](./wireframes.md). Dark theme in the team's palette (gold, lapis blue, faience turquoise, warm black, sand).
- **Software interface:** REST/JSON over HTTPS, documented in [`openapi.yaml`](./openapi.yaml). Supabase Realtime over WebSocket (`wss://*.supabase.co`). Vercel Blob HTTP API through `@vercel/blob`.
- **Hardware interface:** device camera through the browser (`getUserMedia`), optional.
- **Communication:** HTTPS only in production (HSTS with preload).

---

## 7. Traceability to the course specification

Section headings 2.1 to 2.5 follow the course specification's grouping (front end, back end and API, database, security, advanced features and deployment). Each row points to where the item is implemented.

### 7.1 Section 2.1: Front end

| Specification item | Implemented in | Requirements |
|---|---|---|
| Component-based SPA framework | `client/src/main.jsx`, `client/src/App.jsx`, `client/src/components/*` | C-1 |
| Client-side routing with protected routes by role | `client/src/App.jsx`, `client/src/auth/ProtectedRoute.jsx`, `client/src/auth/AuthContext.jsx` | FR-6 |
| Forms with real-time validation and clear errors | `client/src/lib/useForm.js`, `client/src/lib/validators.js`, `client/src/components/Field.jsx`, `client/src/pages/Register.jsx` | FR-1, NFR-A4 |
| Data fetching with loading, empty and error states | `client/src/lib/api.js`, `client/src/components/States.jsx` | FR-8, FR-24 |
| Responsive layout at 1440, 768 and 375 px | `client/src/styles/app.css`, `client/src/styles/landing.css` | NFR-R1 to NFR-R4 |
| WCAG 2.1 AA accessibility | Skip links in `AppShell.jsx` and `Landing.jsx`, `Field.jsx`, `charts.jsx`, `SectionDots.jsx` | NFR-A1 to NFR-A9 |
| Dashboards with charts | `client/src/pages/dashboard/DashboardHome.jsx`, `client/src/components/charts.jsx`, `client/src/pages/admin/AdminHome.jsx` | FR-31, FR-38 |
| Tables with filtering, sorting and pagination | `client/src/pages/dashboard/Activity.jsx`, `client/src/pages/admin/AdminUsers.jsx`, `client/src/components/Pagination.jsx` | FR-33, FR-41 |
| Immersive landing experience | `client/src/pages/Landing.jsx`, `client/src/components/three/*` | FR-7 |
| Front-end tests | `client/src/test/*.test.jsx` | NFR-M4 |

### 7.2 Section 2.2: Back end and REST API

| Specification item | Implemented in | Requirements |
|---|---|---|
| RESTful, versioned API | `server/src/app.js` (`/api/v1`), `server/src/routes/*.js`, `docs/openapi.yaml` | NFR-M2 |
| CRUD for the main resources | `museums.js`, `users.js`, `artifacts.js`, `quests.js` | FR-24 to FR-30, FR-39 to FR-42 |
| Server-side validation | `server/src/middleware/validate.js` + zod schemas in each router | NFR-S4 |
| Central error handling with proper status codes | `server/src/lib/errors.js`, `server/src/middleware/errorHandler.js` | FR-45 |
| Server-side pagination, filtering and sorting | `server/src/lib/pagination.js`; list endpoints in `museums.js`, `users.js`, `artifacts.js`, `dashboard.js`, `reports.js` | FR-8, FR-24, FR-33, FR-41 |
| Business logic on the server (scoring, unlocking) | `server/src/routes/play.js` | FR-13 to FR-18 |
| API documentation | `docs/openapi.yaml` | NFR-M2 |
| API tests | `server/tests/*.test.js` | NFR-M4 |

### 7.3 Section 2.3: Database

| Specification item | Implemented in | Requirements |
|---|---|---|
| Relational schema in 3NF with PK/FK constraints | `server/migrations/001_initial_schema.sql`, `002_jobs_reports_notifications.sql` | `ERD.md` |
| Many-to-many relationships | `museum_staff`, `challenge_prerequisites`, `progress`, `user_badges` (`001_initial_schema.sql`) | FR-12, FR-18, FR-40 |
| Integrity constraints (CHECK, UNIQUE, cascades) | `001_initial_schema.sql`, `002_jobs_reports_notifications.sql` | NFR-REL4 |
| Indexes for the main queries | `001_initial_schema.sql`, `002_jobs_reports_notifications.sql` | NFR-P4 |
| Versioned migrations | `server/src/migrate.js`, `server/scripts/migrate.js`, `server/migrations/*.sql` | NFR-M3 |
| Seed data | `server/src/seed.js`, `server/src/seedData.js`, `003_reference_badges.sql` | 2.6 |
| Managed cloud database | Supabase; `server/infra/supabase-setup.sql`, `server/src/db.js` | C-3 |
| Transactions | `server/src/db.js` (`tx`), used in `users.js`, `quests.js`, `tokens.js`, `jobs.js` | NFR-REL3 |

### 7.4 Section 2.4: Security

| Specification item | Implemented in | Requirements |
|---|---|---|
| Authentication with JWT and secure cookies | `server/src/services/tokens.js`, `server/src/routes/auth.js`, `server/src/middleware/auth.js` | FR-2 to FR-4, NFR-S2 |
| Password hashing | `server/src/routes/auth.js`, `server/src/routes/users.js` (bcrypt, cost 12) | NFR-S1 |
| Role-based access control (three roles) | `server/src/middleware/auth.js` (`authorize`, `museumAccess`), `client/src/auth/ProtectedRoute.jsx` | FR-6, NFR-S3 |
| Protection against SQL injection | Parameterised queries in `server/src/db.js` and every router | NFR-S5 |
| Protection against XSS | `server/src/middleware/sanitize.js`, CSP in `vercel.json` | NFR-S6, NFR-S8 |
| Protection against CSRF | `server/src/app.js` (origin check), SameSite=Strict cookies | NFR-S7 |
| Rate limiting | `server/src/middleware/rateLimit.js`, `rate_limits` table | NFR-S9 |
| Security headers and HTTPS | `helmet` in `server/src/app.js`, `vercel.json` headers | NFR-S8 |
| Secrets management | `server/src/config.js`, Vercel environment variables | NFR-S14 |
| Database hardening | `server/infra/supabase-setup.sql`, `server/migrations/004_lock_down_data_api.sql` | NFR-S12 |

### 7.5 Section 2.5: Advanced features and deployment

| Specification item | Implemented in | Requirements |
|---|---|---|
| Real-time communication (WebSockets) | `server/src/services/realtime.js`, `mq_broadcast` in `server/infra/supabase-setup.sql`, `client/src/lib/realtime.js`, `client/src/components/Leaderboard.jsx`, `client/src/pages/dashboard/DashboardHome.jsx` | FR-10, FR-32, 5.1 |
| Background jobs and scheduled tasks | `server/src/services/jobs.js`, `server/src/routes/reports.js`, `jobs` table, `crons` in `vercel.json` | FR-34, FR-35, 5.2 |
| Cloud file uploads | `server/src/services/storage.js`, `server/src/routes/artifacts.js`, `client/src/pages/dashboard/Artifacts.jsx` | FR-26, 5.3 |
| Notifications | `server/src/services/notifications.js`, `server/src/routes/notifications.js`, `client/src/components/NotificationsBell.jsx` | FR-37 |
| Cloud deployment | `vercel.json`, `api/index.js`; https://musequest.vercel.app | C-4 |
| CI/CD pipeline | `.github/workflows/ci.yml` (tests, build, audit, production smoke check); Vercel Git integration deploys `main` | NFR-M4, NFR-REL5 |
| Health monitoring | `GET /api/health` in `server/src/app.js` | FR-44 |
| Documentation | `docs/SRS.md`, `docs/ERD.md`, `docs/openapi.yaml`, `docs/wireframes.md`, `PRODUCT.md` | |
