# syntax=docker/dockerfile:1

############################################
# Stage 1 — build (TypeScript -> dist)
############################################
FROM node:20-bookworm-slim AS build
WORKDIR /app
# Pin npm to the lockfile's generator (node:20 ships npm 10, which rejects an npm 11 lock).
RUN npm install -g npm@11.15.0

COPY package*.json ./
# --ignore-scripts skips the "prepare": husky install step (husky is a devDep).
RUN npm ci --no-audit --no-fund --ignore-scripts

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# tsc only emits .ts -> .js. The seed (dist/scripts/setup.js) reads CSV/data
# assets next to itself, so copy the data folder into the compiled output.
RUN if [ -d src/scripts/data ]; then mkdir -p dist/scripts && cp -r src/scripts/data dist/scripts/data; fi

############################################
# Stage 2 — production node_modules
############################################
FROM node:20-bookworm-slim AS prod-deps
WORKDIR /app
RUN npm install -g npm@11.15.0
COPY package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund --ignore-scripts

############################################
# Stage 2b — dev (hot-reload; used by docker-compose.dev.yml)
# Source is bind-mounted at runtime and node_modules comes from a named volume
# seeded from this stage. No LibreOffice — PDF export is a production-image feature.
############################################
FROM node:20-bookworm-slim AS dev
WORKDIR /app
RUN npm install -g npm@11.15.0
COPY package*.json ./
RUN npm ci --no-audit --no-fund --ignore-scripts
COPY . .
EXPOSE 8080
CMD ["npm", "run", "dev"]

############################################
# Stage 3 — runtime
############################################
FROM node:20-bookworm-slim AS runtime
ENV NODE_ENV=prod
WORKDIR /app

# LibreOffice + unoconv are required for the DOCX->PDF report export
# (backend calls `unoconv` via execFile). Fonts cover Vietnamese / CJK text.
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      libreoffice-writer \
      libreoffice-calc \
      unoconv \
      fonts-liberation \
      fonts-dejavu \
      fonts-noto-cjk \
 && rm -rf /var/lib/apt/lists/*

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package*.json ./

# Report-template uploads live here; mount a volume in compose to persist them.
RUN mkdir -p uploads/templates logs && chown -R node:node /app
USER node

EXPOSE 8080

# Liveness: the app exposes GET /api/health (no auth).
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=5 \
  CMD node -e "require('http').get('http://127.0.0.1:'+(process.env.PORT||8080)+'/api/health',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"

CMD ["node", "dist/server.js"]
