# Deploy

First draft. Not yet followed on a clean machine (that check is C-11).

## Run with Docker

```bash
printf 'AUTH_SECRET=%s\nCRON_SECRET=%s\n' "$(openssl rand -hex 32)" "$(openssl rand -hex 24)" > .env
docker compose up -d --build            # app + PostgreSQL 18
docker compose run --rm app npx prisma migrate deploy
docker compose run --rm app npx tsx prisma/seed.ts   # optional demo data
```

Open http://localhost:3000. Add `--profile mail` to also start MailHog (inbox on http://localhost:8025, set `SMTP_URL=smtp://mailhog:1025`).

Uploaded files live in the `storage` volume, the database in `dbdata`. Back up both.

The image runs `next start` from the built `.next` folder as a non-root user. `next.config.ts` has no `output: "standalone"`, so the image is larger than it needs to be; setting it is a one-line change by the owner of that file.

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

- The per-IP limit on applications (5 per hour) is held in memory, per server process. With more than one app instance each keeps its own count.
- Resume files are stored on local disk. Use one app instance, or a shared volume, until the S3 driver exists.

## Sign-in throttle

Five failed sign-ins per email and per IP address inside 15 minutes lock further attempts for the rest of the window (FR-M1-05). The counter lives in memory in the app process, which is enough for one deployment. If you run more than one instance, each keeps its own count, so a person could try five times on each. Behind a reverse proxy, pass the client address in `X-Forwarded-For`; without it only the per-email limit applies.
