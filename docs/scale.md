# Scale and load test (FR-M12-06, NFR-23)

Owner: Person C. Script: `loadtest/checkin.js` (k6), prepared by `loadtest/prepare.ts`.

## How to run it

```bash
createdb -T orqestra_demo orqestra_loadtest       # a disposable copy; prepare refuses any other database name
NEXT_DIST_DIR=.next npm run build
DATABASE_URL=.../orqestra_loadtest AUTH_SECRET=... npx tsx loadtest/prepare.ts --users 300
DATABASE_URL=.../orqestra_loadtest AUTH_SECRET=... DEMO_ENABLED=0 npm start &
k6 run -e BASE_URL=http://localhost:3000 loadtest/checkin.js
```

`prepare.ts` does four things to the disposable database:
- tops it up to 300 employees
- makes every day a work day, so a run on a Friday still measures real check-ins
- clears today's check-ins
- writes a signed session per employee, plus the check-in server-action id from the build, to `loadtest/.sessions.json` (git-ignored)

## Result, 11 Dec 2026 (preliminary)

| Scenario | Load | p95 | Target | Errors |
| --- | --- | --- | --- | --- |
| Check-in (the real server action) | 300 employees, one per second over 5 minutes | **28.6 ms** (median 14.4 ms, max 272 ms) | under 500 ms | 0 of 300 |
| Browse leave and agents pages | 100 concurrent users for 5 minutes, 14,900 page loads | **23.1 ms** (median 9.3 ms, max 1.04 s) | under 1.5 s | 0 |
| 20 agents across 300 employees | | **planned** | under 60 s per run | |

All 15,208 requests succeeded (error rate 0 percent, target under 0.5 percent). After the run the database held 300 check-ins for the day.

**Hardware.** This was one Linux container with 4 vCPU (Intel Xeon) and 15 GB of memory. The app (`next start`, production build), PostgreSQL 16 and k6 all shared it. The run used the mock AI provider. This is not the Plan's reference hardware (1 vCPU and 2 GB for the app, plus a small Postgres), so these numbers are not the published result yet. Repeat the run on that hardware before quoting a number.

The agent scenario waits for the agent executor (Person B, `runDueAgents`). Until then, say "load test planned" for agent runs.

An earlier run in the same session sent the 300 check-ins in a burst of 50 at once rather than over 5 minutes. Its check-in p95 was 1.2 s. The burst is harsher than the target describes, but it shows where the limit sits on this hardware.

## Known limits for scale

- The per-IP application limit and the sign-in throttle are held in memory per app process. More than one instance needs a shared store.
- Uploaded files are on local disk until the S3 driver exists. Run one app instance, or use a shared volume.
