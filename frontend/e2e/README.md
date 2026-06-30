# Frontend E2E — auth & token security

End-to-end (Playwright) coverage for the **token-security cluster** (Batch 1).
These run against the **real stack** — Next.js frontend, the Express backend, and
a MongoDB replica set — so they exercise actual httpOnly-cookie handling and the
live refresh-token rotation, which unit tests cannot.

## What is covered

| Spec | Asserts |
|------|---------|
| `login.spec.ts` | After login: access token is **in-memory only** (NOT in `localStorage`); `refreshToken` cookie is **httpOnly + SameSite=Strict** and **not** readable from `document.cookie`. |
| `refresh-security.spec.ts` | `POST /api/auth/refresh` (BFF) returns **only** an access token, never the refresh token, and **rotates** the httpOnly cookie. The removed `GET /api/auth` leak now returns 404/405 and echoes no token. |
| `reload-recovery.spec.ts` | A **hard reload** wipes the in-memory token; the `AuthRehydrateGate` silently re-obtains one from the httpOnly cookie and the user stays authenticated (no bounce to `/auth/login`, token still not in `localStorage`). |
| `logout.spec.ts` | Logout clears client storage, clears the httpOnly cookie (`DELETE /api/auth`), and redirects to `/auth/login`. |
| `pages-smoke.spec.ts` | Data-load safety net: the main authenticated list pages (users, sample-type, test-catalogue, test-indicators, test-list, devices, role-permissions) load, stay authenticated, and render their data table **without** bouncing to login or throwing an uncaught error. Catches broken data-fetching from refactors (e.g. a TanStack Query migration). |

## Prerequisites

- Docker (for the Mongo replica set) — the repo's `docker-compose.yml`.
- Backend `.env` present (real local secrets are reused; never printed/committed).
- `npm install` in `frontend/` (Playwright + Chromium were installed via
  `npx playwright install chromium`).

## Run it (one command)

```bash
frontend/e2e/run.sh                 # all specs
frontend/e2e/run.sh login.spec.ts   # a single spec
```

`run.sh` brings up Mongo, seeds a **throwaway `lis_e2e`** database with an
`admin / 123456` user, starts the backend on **:8090** pointed at that test DB,
then runs Playwright (which starts the frontend dev server itself). The backend
is stopped on exit; your dev Mongo keeps running and **your real data
(`lis_database`) is never touched**.

## Run it (manual / already-running stack)

If you already have Mongo + a backend on a port, point the suite at it:

```bash
# 1. seed a test DB (must contain 'e2e' or 'test' in the name)
cd backend && MONGO_DB_URI="mongodb://localhost:27017/lis_e2e?replicaSet=rs0" \
  npx ts-node src/scripts/seed-e2e.ts

# 2. start a backend against that DB (example port 8090)
MONGO_DB_URI="mongodb://localhost:27017/lis_e2e?replicaSet=rs0" \
  ALLOWED_ORIGINS="http://localhost:3000" PORT=8090 npx ts-node src/server.ts

# 3. run Playwright (it starts the frontend; override the backend origin if needed)
cd frontend && E2E_API_BASE_URL="http://localhost:8090/api" npx playwright test
```

The HTML report is written to `e2e/.artifacts/playwright-report/` (gitignored).

## Still verify manually

These browser/UX details are out of scope for this suite and remain worth a
quick manual check:

- The `Secure` cookie flag in a real **HTTPS/production** deploy (dev is http, so
  `Secure` is intentionally omitted).
- Logout resilience when the **backend is down** (client must still clear state +
  redirect) — hard to script without killing the backend mid-test.
- Visual/UX of the login error toast on bad credentials.
