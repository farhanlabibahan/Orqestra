# Orqestra

An HR and hiring workspace for small firms: people, attendance, leave, exit handover, hiring with evidence-based screening, and agents that watch for problems. A Next.js web app with a Tauri desktop shell.

Source documents: `Orqestra Build-From-Scratch Plan.pdf`, `PRD.md`, `design.md`, `task_distribution and phase.md`.

## Run it

```bash
npm install
cp .env.example .env          # fill in DATABASE_URL, AUTH_SECRET, CRON_SECRET, APP_URL
npx prisma migrate deploy     # needs a PostgreSQL database
npm run dev                   # http://localhost:3000, opens the welcome and company setup
```

On a new database the first screen is the company setup (company details, your account, optionally a second admin). To look around first, press "Explore the demo company": a separate demo database with a 40-person company (`npm run demo:setup` creates it once).

```bash
npm test                      # unit tests, no database needed
npm run e2e                   # browser tests on a throwaway database: roles, leave privacy, accessibility
npm run build
```

`npm run e2e` needs PostgreSQL (from `DATABASE_URL`) and a Chromium for Playwright (`npx playwright install chromium`; set `PW_CHROMIUM_PATH` to use a browser you already have). It creates its own database, starts the app on it, and removes both afterwards.

## Desktop app (Tauri)

The desktop window loads the Next.js app by URL (design.md 9.3, option A).

```bash
npm run tauri:dev             # starts the web app if needed, opens the window
ORQESTRA_URL=https://your-deployment npm run tauri:dev
npm run tauri:build           # packaged app
```

Requires the Rust toolchain (rustup).

## What is built

| Area | Where | Notes |
|---|---|---|
| Company setup, sign-in, invites, roles, settings, audit log | `src/app/setup`, `src/server/auth*`, `src/lib/roles.ts` | Signed-cookie sessions, 12 hours. Five failed sign-ins per email and per IP lock for 15 minutes (in memory, see `docs/deploy.md`). |
| Employees, attendance, leave, exit workspace | `src/server/hr`, `src/lib/hr-policy.ts`, `src/lib/leave-rules.ts` | Rules are pure functions with unit tests; Friday and Saturday are the default weekend. |
| Data rights (export, anonymise, retention) | `src/server/rights.ts` | Admin page at Settings, Data rights. |
| Single sign-on (OpenID Connect) and calendar feed | `src/server/oidc*.ts`, `src/server/ics-feed.ts` | SSO is off until `OIDC_*` is set; people must already have an account. |
| Bangla and English | `src/lib/i18n.ts`, `src/messages` | Attendance, leave and exit are translated. Needs review by a native speaker. |
| AI layer and agent compiler | `src/server/ai`, `src/server/agents` | Mock provider by default; no screen uses the compiler yet. |
| Jobs and applications | `src/server/hiring`, `src/app/(app)/hiring` | Consent is required; PDF and DOCX résumés are read and chunked. |

Per-area notes and the requirement rows each one covers are in `docs/results/`:
`a-exit.md`, `a-data-rights.md`, `a-oidc.md`, `a-bangla.md`, `b-phase1.md`, `c-phase1.md`.

## Known differences from the plan

- Sessions use the app's own signed cookie, not Auth.js; OIDC is implemented directly, so the Auth.js adapter tables were not added.
- `npm run seed` adds nothing to a real database (the demo seed wipes tables). Use `npm run seed:demo` for the demo company.
- Real AI providers (HTTP, Anthropic, Ollama) were only tested against a fake endpoint.
- The Docker image and the CI workflow have not been run.

## Layout

The [three-role access architecture](docs/access-architecture.md) maps the target Employee portal, HR workspace and Super Admin controls to routes and server modules. It also documents the migration from the current role model. See `task_distribution and phase.md` section 3 for who owns each folder. Design tokens (aqua blue palette) are in `src/app/globals.css` and `design.md`.
