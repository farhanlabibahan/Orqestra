# Orqestra

An HR and hiring workspace for small firms. Phase 0 (skeleton) is in place: the app shell, navigation, design tokens, Prisma schema, shared interfaces and a Tauri desktop shell. Feature modules come in Phase 1 onward.

Source documents: `Orqestra Build-From-Scratch Plan.pdf`, `PRD.md`, `design.md`, `task_distribution and phase.md`.

## Run it

```bash
npm install
cp .env.example .env        # fill in the secrets
npx prisma generate
npm run dev                 # http://localhost:3000
npm test                    # unit tests, no database needed
npm run build
```

## Desktop app (Tauri)

The desktop window loads the Next.js app by URL (design.md 9.3, option A). Run `npm run dev` first, then:

```bash
npm run tauri:dev           # starts the web app if needed, opens the window
ORQESTRA_URL=https://your-deployment npm run tauri:dev   # any other server
npm run tauri:build         # packaged app
```

Requires the Rust toolchain (rustup). The window's capability grants only `core:default` and only to the local app origin.

## Phase 0 status

- Next.js 16 (App Router), Tailwind v4 with the design tokens in `src/app/globals.css`, micro1 as the primary font.
- Sidebar with grouped navigation, collapse (Ctrl/Cmd+B, saved), compact drawer.
- Stub routes for every module page; each names the module that builds it.
- Prisma schema (complete, Plan section 4 plus `LoginToken` and `Attendance.late`), validated and generated. No migration yet (needs a database).
- Typed interfaces that the three builders code against (`src/server/*`, `src/lib/*`).
- Cron route `/api/cron/agents` (bearer `CRON_SECRET`), `/api/cron/retention`, `/api/health`.
- Tests: 16 passing. CI runs lint, typecheck, test and build.

Not yet: sign-in (Auth.js), the first-run `/setup` logic, database migrations, seed data, and the micro1 font file (see `public/fonts/README.md`).

## Layout

See `task_distribution and phase.md` section 3 for who owns each folder.
