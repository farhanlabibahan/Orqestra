# Deploy

One page. Owner: Person C. **Clean-machine test: not done yet.** Someone who did not write this page follows it on a clean machine and records the time below (FR-M12-05).

## Run with Docker

Needs Docker with Compose v2 and `openssl`.

```bash
git clone <repository> orqestra && cd orqestra
printf 'AUTH_SECRET=%s\nCRON_SECRET=%s\nPOSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 32)" "$(openssl rand -hex 24)" "$(openssl rand -hex 24)" > .env
docker compose up -d --build                          # db, migrate (runs once), app, scheduler
docker compose run --rm app npx tsx prisma/seed.ts    # optional: base data
```

Open http://localhost:3000 and finish the setup screens. Check the stack with `docker compose ps`: `migrate` shows *exited (0)*, and the others show *running*. `curl localhost:3000/api/health` reports the database and AI status.

What runs:
- **`db`** runs PostgreSQL 18, with its data in the `dbdata` volume.
- **`migrate`** applies migrations once, and the app waits for it.
- **`app`** is the web app, with uploads in the `storage` volume.
- **`scheduler`** calls `/api/cron/agents` every 5 minutes with `CRON_SECRET`. That route runs due agents, the weekly briefing check and the retention job.

Add `--profile mail` to also start MailHog (inbox on http://localhost:8025, set `SMTP_URL=smtp://mailhog:1025`).

The image runs `next start` as a non-root user. `next.config.ts` has no `output: "standalone"` yet, so the image is larger than it needs to be.

## Back up and restore

```bash
deploy/backup.sh /var/backups/orqestra       # gzip'd pg_dump, keeps 14 days (KEEP_DAYS)
# nightly: 30 2 * * * cd /opt/orqestra && deploy/backup.sh /var/backups/orqestra
gunzip -c /var/backups/orqestra/orqestra-<stamp>.sql.gz | docker compose exec -T db psql -U orqestra -d orqestra
```

The dump uses `--clean --if-exists`, so it restores over an existing database.

The restore line was tested on 11 Dec 2026 with PostgreSQL 16 outside Docker. Row counts matched for users, employees, attendance, applications, evaluations and events, and a second restore over the same database gave no errors. Repeat the test once through `docker compose exec` on the deploy machine.

Uploaded files are not in the dump. Back up the `storage` volume with your usual volume backup.

## A stack per customer

```bash
deploy/new-tenant.sh acme 3001 --start     # tenants/acme/.env with fresh secrets; app on port 3001
```

Each tenant has its own compose project, database volume and storage volume. `tenants/` is git-ignored because it holds secrets.

## Without Docker

Use a managed PostgreSQL and any Node 22 host. Set the variables below, then run `npm ci && npx prisma migrate deploy && npm run build && npm start`. Schedule `curl -H "Authorization: Bearer $CRON_SECRET" $APP_URL/api/cron/agents` every 5 minutes with the host's scheduler. For data that must stay in Bangladesh, use Docker on a local host.

## Clean-machine test (FR-M12-05)

| Date | Person (did not write this page) | Machine | Time from clone to sign-in | Problems found |
| --- | --- | --- | --- | --- |
| not done yet | | | | |

## Environment variables

| Variable | Required | Default | What it does |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | none | PostgreSQL connection string. Compose sets it for the bundled database. |
| `AUTH_SECRET` | yes | none | Signs session cookies. At least 32 random characters. |
| `CRON_SECRET` | yes | none | Shared secret for scheduled calls to `/api/cron/*`. At least 24 random characters. |
| `APP_URL` | yes | `http://localhost:3000` in Compose | Public address of the app, used in links and emails. |
| `AI_PROVIDER` | no | `mock` | `mock`, `http`, `anthropic` or `ollama`. `mock` needs no network. |
| `AI_SERVICE_URL` | with `http` | none | Address of the AI service. Leave unset, not empty, when unused. |
| `AI_SERVICE_TOKEN` | with `http` | none | Bearer token for the AI service. |
| `AI_TIMEOUT_MS` | no | `20000` | Time allowed for one AI call. |
| `AI_MODEL_COMPILE` | no | provider default | Model used to compile agent descriptions. |
| `AI_MODEL_EVALUATE` | no | provider default | Model used for evidence-checked review. |
| `AI_MODEL_CRITERIA` | no | provider default | Model used to draft job criteria. |
| `SMTP_URL` | no | none | Outgoing email, for example `smtp://mailhog:1025`. Unset means no email is sent. |
| `OIDC_ISSUER` | no | none | Issuer URL of an OpenID Connect provider. With the next two, the sign-in page shows a single sign-on button. People must already have an account; the provider never creates one. |
| `OIDC_CLIENT_ID` | no | none | Client ID registered with the provider. The redirect address is `APP_URL/api/auth/oidc/callback`. |
| `OIDC_CLIENT_SECRET` | no | none | Client secret for the provider. |
| `OIDC_NAME` | no | `Single sign-on` | Label on the sign-in button. |
| `STORAGE_DRIVER` | no | `local` | `local` stores files on disk. `s3` is not built yet. |

Also read by the app, not in `.env.example`: `STORAGE_DIR` (folder for uploads; Compose sets `/data/storage`, default `./storage`), `POSTGRES_PASSWORD` (Compose only).

CI fails when a variable in `.env.example` is missing from this table.

## Known limits

- The per-IP limit on applications (5 per hour) is held in memory, per server process. With more than one app instance each keeps its own count. The public careers form has its own counter, separate from the admin form.
- Resume files are stored on local disk. Use one app instance, or a shared volume, until the S3 driver exists.

## Before the careers page is public (M13)

The careers pages (`/careers`, `/careers/<job>`) and the form behind them (`POST /api/careers/apply`) need no sign-in. Check these before you link to them:

1. **Real company only:** set `DEMO_ENABLED=0` on a shared server, so the public pages always show the real company.
2. **Client address:** the reverse proxy passes the visitor's address in `X-Forwarded-For`. Without it every visitor shares one count of 5 per hour.
3. **One instance:** the per-IP limit is in memory (see Known limits). With more than one instance, a visitor gets 5 per hour on each.
4. **Honeypot:** the hidden `website` field is in the form. A filled-in value is refused with a plain message.
5. **Only OPEN jobs** are listed or accept applications. Drafts and closed jobs read "This role is not open".

## Sign-in throttle

Five failed sign-ins per email and per IP address inside 15 minutes lock further attempts for the rest of the window (FR-M1-05). The counter lives in memory in the app process, which is enough for one deployment. If you run more than one instance, each keeps its own count, so a person could try five times on each. Behind a reverse proxy, pass the client address in `X-Forwarded-For`; without it only the per-email limit applies.
