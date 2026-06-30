# Deploying LIS with Docker

Full-stack deployment: **MongoDB** (single-node replica set — required for the
backend's multi-document transactions) + **backend** (Express/TypeScript) +
**frontend** (Next.js, standalone).

```
  browser ──HTTP──▶ frontend :3000 ──(server-side BFF)──▶ backend :8080 ──▶ mongo :27017 (rs0)
     │                                                         ▲
     └──────────────── HTTP /api ──────────────────────────────┘
```

Files:
- `backend/Dockerfile`, `frontend/Dockerfile` — multi-stage images
- `docker-compose.prod.yml` — the 4 services (mongo, mongo-setup, backend, frontend)
- `.env.prod.example` — copy to `.env.prod` and fill in

---

## 1. Prerequisites

- Docker Engine 24+ and the Docker Compose plugin (`docker compose version`).
- ~2 GB free RAM and ~3 GB disk (the backend image bundles LibreOffice for PDF export).
- Ports `8080` (backend) and `3000` (frontend) free, or change them in `.env.prod`.

---

## 2. Configure

```bash
cd /path/to/lis
cp .env.prod.example .env.prod
```

Generate the secrets (each must be **≥ 32 chars and distinct** — the backend
refuses to boot in prod otherwise):

```bash
openssl rand -base64 48   # paste into JWT
openssl rand -base64 48   # paste into JWT_REFRESH   (must differ from JWT)
openssl rand -base64 48   # paste into HIS_HMAC_SECRET
```

Then edit `.env.prod`:

| Variable | Set to |
|----------|--------|
| `NEXT_PUBLIC_API_BASE_URL` | The URL the **browser** uses to reach the backend. Local: `http://localhost:8080/api`. Domain: `https://lis.example.com/api`. |
| `ALLOWED_ORIGINS` | The origin(s) where users **open the app** (browser). Local: `http://localhost:3000`. |
| `FE_BASE_URL` | Same as the frontend origin. |
| `JWT`, `JWT_REFRESH`, `HIS_HMAC_SECRET` | The generated secrets. |
| `HIS_HMAC_CLIENT_ID` | Any stable identifier, e.g. `lis-his-client`. |

> ℹ️ `NEXT_PUBLIC_API_BASE_URL` is applied to the browser at **runtime**: the compose
> maps it to `RUNTIME_API_BASE_URL`, which the frontend injects into `window.__ENV`
> on each request. Change it and **restart** the frontend — no rebuild needed. The
> value is also baked into the bundle as a fallback, so one pre-built image works
> across qa/staging/prod by just varying this var.

---

## 3. Build & start

```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
```

Startup order is enforced automatically: `mongo` → `mongo-setup` (initialises the
replica set) → `backend` (waits for the set) → `frontend` (waits for the backend
health check).

Check status (wait until backend/frontend are `healthy`):

```bash
docker compose -f docker-compose.prod.yml ps
```

---

## 4. Seed the database (first deploy only)

Creates permissions, roles, sample/reference data, and the default users. It is
**interactive** (answer `y`/`n` per section):

```bash
docker compose -f docker-compose.prod.yml exec backend node dist/scripts/setup.js
```

Default login created: **`admin` / `123456`** — change this password immediately
after first login.

---

## 5. Verify

```bash
# Backend liveness + DB readiness
curl -fsS http://localhost:8080/api/health        # {"status":"ok",...}
curl -fsS http://localhost:8080/api/health/ready   # 200 when Mongo is connected

# Frontend
curl -fsSI http://localhost:3000/auth/login | head -1   # HTTP/1.1 200 OK
```

Open `http://localhost:3000` and log in.

---

## 6. Operate

```bash
# Logs (follow)
docker compose -f docker-compose.prod.yml logs -f backend
docker compose -f docker-compose.prod.yml logs -f frontend

# Restart one service
docker compose -f docker-compose.prod.yml restart backend

# Apply code changes (rebuild + recreate)
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build

# Stop (keep data)
docker compose -f docker-compose.prod.yml down

# Stop and DELETE all data (mongo + uploads volumes)
docker compose -f docker-compose.prod.yml down -v
```

### Backup / restore MongoDB

```bash
# Backup
docker compose -f docker-compose.prod.yml exec mongo \
  mongodump --db "$MONGO_DB_NAME" --archive > lis-backup-$(date +%F).archive

# Restore
docker compose -f docker-compose.prod.yml exec -T mongo \
  mongorestore --archive < lis-backup-YYYY-MM-DD.archive
```

---

## 7. Production hardening (real domain + HTTPS)

For anything beyond a single local host, put a reverse proxy (nginx / Caddy /
Traefik) in front and terminate TLS there:

1. Route `https://lis.example.com/`     → `frontend:3000`
2. Route `https://lis.example.com/api`  → `backend:8080` (or use a separate `api.` host)
3. In `.env.prod`:
   - `NEXT_PUBLIC_API_BASE_URL=https://lis.example.com/api`
   - `ALLOWED_ORIGINS=https://lis.example.com`
   - `FE_BASE_URL=https://lis.example.com`
   - `TRUST_PROXY=1` (so rate-limits and client IPs use `X-Forwarded-For`)
   - `OUTBOUND_HTTP_ALLOWED_HOSTS=<your HIS host>` (enforce the outbound allowlist)
4. Restart the frontend (`docker compose ... up -d` or `restart frontend`) — the new
   `NEXT_PUBLIC_API_BASE_URL` is applied at runtime via `RUNTIME_API_BASE_URL`; no rebuild needed.

The frontend→backend **server-side** calls always use the internal
`INTERNAL_API_BASE_URL=http://backend:8080/api` (set in the compose), independent
of the public URL, so the BFF refresh flow works regardless of the proxy setup.

Other notes:
- The Mongo replica set is **single-node** (gives transactions, not high
  availability). For HA, run a real 3-node set and point `MONGO_DB_URI` at it.
- Keep `.env.prod` out of version control and off shared hosts.
- Cookies are marked `Secure` only when `NODE_ENV=prod` **and** served over HTTPS.

---

## 8. Troubleshooting

| Symptom | Cause / fix |
|---------|-------------|
| Backend exits at boot with a JWT/secret error | A secret is `< 32` chars, a `change-me` placeholder, or `JWT == JWT_REFRESH`. Regenerate with `openssl rand -base64 48`. |
| Backend can't reach Mongo / transaction errors | `mongo-setup` didn't initialise the set. `docker compose logs mongo-setup`; re-run `up`. The URI must be `...?replicaSet=rs0`. |
| Login works but every request 401s / CORS errors | `ALLOWED_ORIGINS` doesn't match the browser origin, or `NEXT_PUBLIC_API_BASE_URL` isn't browser-reachable. |
| Frontend shows blank/login loop after deploy behind a domain | `NEXT_PUBLIC_API_BASE_URL` isn't browser-reachable. It's applied at runtime — fix it in `.env.prod` and `restart frontend` (no rebuild). |
| PDF report export fails | LibreOffice/`unoconv` ships in the backend image; check `docker compose logs backend` for conversion errors and that the report `.docx` template was uploaded. |
| Port already in use | Change `BACKEND_PORT` / `FRONTEND_PORT` in `.env.prod`. |

---

## 9. Local development (containerised, hot-reload)

`docker-compose.prod.yml` is for **production** and for **QA of a release** (it
runs the real production images). For **active development**, use the dev stack —
it bind-mounts the source and hot-reloads (backend nodemon, frontend `next dev`),
so no host Node is needed:

```bash
docker compose -f docker-compose.dev.yml up        # first run builds the dev images
```

- App on `http://localhost:3000`, API on `http://localhost:8080`, dev Mongo on `27018`.
- Edit files on the host → they reload inside the containers (watching uses polling
  so changes cross the bind mount reliably).
- Runs with `NODE_ENV=dev` (relaxed secret checks, dev logging) and built-in dev
  config — **no `.env` needed**. It uses its own `lis_dev` database + volumes,
  isolated from prod.
- Override ports if 8080/3000 are taken: `BACKEND_PORT=18080 FRONTEND_PORT=13000 docker compose -f docker-compose.dev.yml up`.
- Seed the dev DB: `docker compose -f docker-compose.dev.yml exec backend npm run seed`.
- Not included in the dev backend image: LibreOffice/unoconv (PDF export is a
  production-image feature) — use the prod stack to test PDF export.

> There is also a minimal `docker-compose.yml` (Mongo only, replica-set member
> `127.0.0.1`) for running the backend/frontend **directly on the host** with
> `npm run dev` — an alternative to the containerised dev stack above.
