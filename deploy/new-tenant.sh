#!/usr/bin/env sh
# One customer, one stack (NFR-29). Owner: Person C.
#   deploy/new-tenant.sh <name> <port> [--start]
# Creates tenants/<name>/ with its own .env (fresh secrets) and a copy of docker-compose.yml.
# Each tenant gets its own database volume and storage volume, isolated by the compose project name.
set -eu
NAME="${1:?Usage: deploy/new-tenant.sh <name> <port> [--start]}"
PORT="${2:?Give the port the app should listen on, for example 3001}"
case "$NAME" in *[!a-z0-9-]*|"") echo "Use lower-case letters, digits and dashes for the name"; exit 1 ;; esac
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIR="$ROOT/tenants/$NAME"
if [ -e "$DIR/.env" ]; then echo "Tenant $NAME already exists: $DIR"; exit 1; fi
mkdir -p "$DIR"
sed "s/\"3000:3000\"/\"$PORT:3000\"/" "$ROOT/docker-compose.yml" > "$DIR/docker-compose.yml"
umask 077
cat > "$DIR/.env" <<ENV
COMPOSE_PROJECT_NAME=orqestra-$NAME
POSTGRES_PASSWORD=$(openssl rand -hex 24)
AUTH_SECRET=$(openssl rand -hex 32)
CRON_SECRET=$(openssl rand -hex 24)
APP_URL=http://localhost:$PORT
AI_PROVIDER=mock
ENV
echo "Created $DIR (app on port $PORT). Secrets are in $DIR/.env; keep that file private."
if [ "${3:-}" = "--start" ]; then
  # The build context stays the repository root, so every tenant runs the same code.
  (cd "$DIR" && docker compose --project-directory "$ROOT" -f docker-compose.yml --env-file .env up -d --build)
fi
