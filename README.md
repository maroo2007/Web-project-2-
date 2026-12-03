# MuseQuest

**Scan. Solve. Discover.** MuseQuest turns a museum visit into a trail of riddles. Visitors scan the code beside an artifact, solve a riddle about it, and unlock the next step. Curators build the trails, print QR codes and watch live analytics. One platform hosts many museums.

| | |
|---|---|
| **Live app** | https://musequest.vercel.app |
| **Health check** | https://musequest.vercel.app/api/health |
| **API base** | https://musequest.vercel.app/api/v1 ([OpenAPI spec](docs/openapi.yaml)) |
| **Course** | Web Engineering & Architecture, Level 3 capstone |
| **Team** | Marwan, Sherif, Haneen, Salma |
| **Category** | Original problem statement: gamified museum engagement and analytics platform (EdTech / cultural heritage) |

> The three museums, their visitors and scores are **demo data**. The museums are fictional; the history in the riddles is real.

## Test accounts (one per role)

| Role | Email | Password | Lands on |
|---|---|---|---|
| Super admin | `admin@musequest.test` | `Admin#Quest2026` | `/admin` |
| Curator (staff) | `curator@musequest.test` | `Curator#Quest2026` | `/dashboard` (Nile Valley Museum and Pharos Maritime Museum) |
| Visitor | `visitor@musequest.test` | `Visitor#Quest2026` | `/play` |

A second curator, `aswan.curator@musequest.test` (same password as the curator), manages only the Nubian Heritage House, which shows the per-museum permission checks. Anyone can also create a visitor account at `/register`.

To try the game without a phone: sign in as the visitor, open **Scan**, type `PMM-001`, solve it, then `PMM-002` and `PMM-003` to finish the "Light over the Harbour" trail and get the certificate.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    SPA["React SPA (Vite)<br/>React Router guards<br/>React Query state<br/>three.js journey"]
  end
  subgraph Vercel
    CDN["Static hosting + CDN<br/>client/dist"]
    API["Serverless function<br/>Express app /api/v1"]
    CRON["Vercel Cron<br/>05:00 UTC daily"]
    BLOB[("Vercel Blob<br/>artifact photos")]
  end
  subgraph Supabase
    PG[("PostgreSQL 17<br/>17 tables, RLS locked")]
    RT["Realtime<br/>WebSocket broadcast"]
  end
  SPA -- HTTPS --> CDN
  SPA -- "fetch, HTTP-only JWT cookies" --> API
  API -- "pg over TLS (pooler)" --> PG
  API -- "upload" --> BLOB
  CRON -- "Bearer CRON_SECRET" --> API
  PG -- "realtime.send()" --> RT
  RT -- "wss:// broadcast" --> SPA
  GH["GitHub<br/>PRs + Actions CI"] -- "push to main" --> Vercel
```

- **Frontend** (`client/`): React 19 + Vite, React Router with role-based route guards (`client/src/auth/ProtectedRoute.jsx`), TanStack Query for server state, a context for auth and one for the selected museum. The landing page is a scroll-driven 3D journey built with three.js through react-three-fiber (`client/src/components/three/`). Dashboards use Recharts.
- **Backend** (`server/`): Node.js + Express REST API, versioned under `/api/v1`, with zod validation, a central error handler, Postgres-backed rate limiting, CORS allow-list, CSRF origin check, Helmet headers and XSS stripping. Runs as one Vercel serverless function (`api/index.js`) and as a normal server locally.
- **Database**: PostgreSQL on Supabase. SQL migrations in `server/migrations/`, a seed script with a month of realistic demo activity, foreign keys, CHECK constraints and indexes. See the [ERD](docs/ERD.md).

### Advanced workflows (beyond CRUD)

1. **Real-time updates over WebSockets.** The API publishes broadcasts from Postgres (`realtime.send` through `public.mq_broadcast`), Supabase Realtime pushes them over `wss://` to subscribed browsers. Used by the public live leaderboard, the curator "Live now" feed and charts, and notifications. Messages carry no private data; clients refetch through the authenticated API.
2. **Background job queue and scheduled reports.** `jobs` table with `FOR UPDATE SKIP LOCKED` claiming, retries with back-off and failure tracking. Curators request a report (HTTP 202); the worker runs after the response (`waitUntil`) and Vercel Cron runs it every morning, also enqueuing a daily report per museum. Curators are notified when it is ready.
3. **Cloud file uploads.** Curators upload artifact photos; the API checks the real file signature (JPEG/PNG/WebP, 4 MB max) and stores them in Vercel Blob (CDN-served).

### Roles and permissions (enforced on the server)

| Capability | Visitor | Curator | Super admin |
|---|:-:|:-:|:-:|
| Play quests, scan, earn badges | ✓ | ✓ | ✓ |
| Manage artifacts, quests, QR codes, reports for **assigned** museums | | ✓ | ✓ (all) |
| Museum analytics dashboard, activity table | | ✓ | ✓ |
| Create/edit museums, assign curators | | | ✓ |
| Manage users and roles, platform overview | | | ✓ |

`authorize(...roles)` and `museumAccess()` in `server/src/middleware/auth.js` check every request; hiding links in the UI is only a convenience.

## Security

- Passwords hashed with bcrypt (cost 12, per-password salt).
- Stateless JWT access token (15 min) and a refresh token (7 days) in **HTTP-only, Secure, SameSite=Strict** cookies. Refresh tokens are stored hashed and **rotated on every use**; reusing an old token revokes the whole session family.
- Parameterized SQL everywhere; zod validation on every input; HTML stripped from stored text; React escaping on output.
- Strict CORS allow-list, origin check on state-changing requests, Helmet and a Content-Security-Policy (`vercel.json`).
- Rate limiting shared across serverless instances (Postgres counters): 10 auth attempts per minute per IP, 120 API requests per minute per user, 30 answers per minute.
- Least-privilege database role for the API; row level security blocks Supabase's public Data API from every table.
- No secrets in Git: all configuration comes from environment variables (`server/.env.example`, `client/.env.example`).

## Running locally

Requirements: Node.js 20+ and a Postgres database (the team uses the Supabase project; any Postgres 14+ works).

```bash
npm install
cp server/.env.example server/.env      # fill in DATABASE_URL and secrets
cp client/.env.example client/.env      # optional: enables live updates
npm run seed                             # runs migrations, then loads demo data
npm run dev:server                       # API on http://localhost:4000
npm run dev:client                       # app on http://localhost:5173
```

First-time database setup on Supabase: run `server/infra/supabase-setup.sql` once in the SQL editor (creates the least-privilege role and the broadcast function).

| Script | What it does |
|---|---|
| `npm run migrate` | Applies new SQL migrations (tracked in `schema_migrations`) |
| `npm run seed -- --reset` | Wipes and reseeds demo data |
| `npm test` | 33 API integration tests + 13 front-end tests |
| `npm run build` | Production build of the client |

## Testing

- **API integration tests** (`server/tests/`, Vitest + Supertest): run against a real Postgres engine in memory (PGlite), with the real migrations and seed. They cover registration and hashing, login, refresh-token rotation and reuse detection, RBAC for all three roles, museum scoping, the game rules (locked steps, scoring, hints, QR bonus, quest completion), answers never leaking, pagination, combined filters, SQL injection, XSS stripping, CORS, rate limiting, the job queue and cron, upload validation and the health check.
- **Front-end tests** (`client/src/test/`, Vitest + Testing Library): route guards per role, real-time form validation, login error handling, registration flow, pagination and QR parsing.

## Deployment and CI/CD

- **Hosting:** Vercel (static SPA + one serverless function, region fra1) with HTTPS; managed Postgres and Realtime on Supabase (eu-central-1); Vercel Blob for files.
- **Pipeline:** every pull request and push to `main` runs GitHub Actions (`.github/workflows/ci.yml`): install, API tests, front-end tests, production build and dependency audit. Vercel's Git integration deploys `main` to production automatically; its build runs pending database migrations first (`npm run vercel-build`). After the deploy, CI checks `/api/health` until the database reports `up`.
- **Scheduled job:** `vercel.json` registers the daily cron at 05:00 UTC.

## Documentation

- [Software Requirements Specification](docs/SRS.md)
- [Entity-relationship diagram](docs/ERD.md)
- [REST API specification (OpenAPI 3.1)](docs/openapi.yaml)
- [Low-fidelity wireframes](docs/wireframes.md)
- [Final technical report (PDF)](docs/MuseQuest-Technical-Report.pdf)
- Design system: [PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md)

## Credits

Low-poly 3D models from [Poly Pizza](https://poly.pizza), recoloured in code to the MuseQuest palette:

| Model | Author | Licence |
|---|---|---|
| Astronaut (animated explorer), Palm Tree, Rocks | Quaternius | CC0 |
| Anubis Statue | Zach Miller | CC-BY 3.0 |
| Pyramid, Pyramids, Camel | Poly by Google | CC-BY 3.0 |
| Step Pyramid | Jarlan Perez | CC-BY 3.0 |
| Floating City | Mikael Ganehag Brorsson | CC-BY 3.0 |
| Floating Island (two variants) | J-Toastie | CC-BY 3.0 |
| Lotus | Nadja Haldimann | CC-BY 3.0 |

Fonts: Bricolage Grotesque and Atkinson Hyperlegible Next (SIL Open Font License), self-hosted.

## Project structure

```
api/index.js              Vercel entry, wraps the Express app
server/
  src/app.js              middleware chain and /api/v1 router
  src/routes/             auth, museums, users, artifacts, quests, play, leaderboard, dashboard, reports, notifications
  src/middleware/         auth + RBAC, validation, rate limiting, sanitising, error handler
  src/services/           tokens, realtime, storage, jobs, notifications
  migrations/             SQL migrations 001-004
  tests/                  API integration tests
client/
  src/pages/              landing, auth, museums, play/*, dashboard/*, admin/*
  src/components/three/   3D journey scene
  src/test/               front-end tests
docs/                     SRS, ERD, OpenAPI, wireframes, report
```
