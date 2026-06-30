#!/usr/bin/env bash
#
# One-command E2E runner: brings up the full stack and runs the Playwright
# auth/token-security suite, then tears the backend down.
#
#   Mongo (replica set, docker)  ->  backend (:8090, throwaway lis_e2e DB)
#                                ->  Playwright (starts the frontend itself)
#
# Your real data is never touched: a dedicated `lis_e2e` database is used, and
# the seed refuses any non-test database name. Your dev Mongo is left running.
#
# Usage:
#   frontend/e2e/run.sh                # run all specs
#   frontend/e2e/run.sh login.spec.ts  # run one spec
#
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
FE="$ROOT/frontend"
BE="$ROOT/backend"

MONGO_URI="mongodb://localhost:27017/lis_e2e?replicaSet=rs0"
BACKEND_PORT="${E2E_BACKEND_PORT:-8090}"

log() { printf '\n\033[1;36m[e2e]\033[0m %s\n' "$*"; }

log "1/4 Starting Mongo (replica set) via docker compose…"
docker compose -f "$ROOT/docker-compose.yml" up -d >/dev/null
log "Waiting for replica set PRIMARY…"
for _ in $(seq 1 60); do
    state="$(docker exec lis_mongo mongosh --quiet --eval 'try{rs.status().myState}catch(e){0}' 2>/dev/null || echo 0)"
    [ "$state" = "1" ] && { log "Mongo PRIMARY ready."; break; }
    sleep 1
done

log "2/4 Seeding throwaway lis_e2e database (admin/123456)…"
( cd "$BE" && MONGO_DB_URI="$MONGO_URI" npx ts-node src/scripts/seed-e2e.ts )

log "3/4 Starting backend on :$BACKEND_PORT (test DB)…"
( cd "$BE" && MONGO_DB_URI="$MONGO_URI" ALLOWED_ORIGINS="http://localhost:3000" PORT="$BACKEND_PORT" \
    npx ts-node src/server.ts >/tmp/e2e-backend.log 2>&1 ) &
BE_PID=$!
cleanup() {
    log "Tearing down backend (pid $BE_PID)…"
    kill "$BE_PID" 2>/dev/null || true
    wait "$BE_PID" 2>/dev/null || true
}
trap cleanup EXIT

log "Waiting for backend health…"
for _ in $(seq 1 60); do
    if curl -sf "http://localhost:$BACKEND_PORT/api/health" >/dev/null 2>&1; then
        log "Backend healthy."
        break
    fi
    sleep 1
done

log "4/4 Building frontend (E2E backend origin baked in) + running Playwright…"
cd "$FE"
NEXT_PUBLIC_API_BASE_URL="http://localhost:$BACKEND_PORT/api" NEXT_PUBLIC_LOGIN_PAGE="/auth/login" \
    NEXT_PUBLIC_DEBUG="false" PORT="3000" IP_ALLOWED="localhost" npm run build
E2E_API_BASE_URL="http://localhost:$BACKEND_PORT/api" npx playwright test "$@"
