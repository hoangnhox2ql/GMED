# syntax=docker/dockerfile:1

############################################
# Stage 1 — dependencies
############################################
FROM node:20-bookworm-slim AS deps
WORKDIR /app
# Pin npm to the version that generated the committed lockfile (node:20 ships npm 10,
# which rejects an npm 11 lock).
RUN npm install -g npm@11.15.0
COPY package*.json ./
RUN npm ci --no-audit --no-fund

############################################
# Stage 2 — build (Next.js standalone)
############################################
FROM node:20-bookworm-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# NEXT_PUBLIC_* are INLINED into the client bundle at build time, so they must be
# the BROWSER-facing values (reachable from the end user's browser). The server
# env.config also validates these at build, so PORT/IP_ALLOWED are provided too.
ARG NEXT_PUBLIC_API_BASE_URL
ARG NEXT_PUBLIC_LOGIN_PAGE=/auth/login
ARG NEXT_PUBLIC_DEBUG=false
ARG IP_ALLOWED=localhost
ARG PORT=3000
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL \
    NEXT_PUBLIC_LOGIN_PAGE=$NEXT_PUBLIC_LOGIN_PAGE \
    NEXT_PUBLIC_DEBUG=$NEXT_PUBLIC_DEBUG \
    IP_ALLOWED=$IP_ALLOWED \
    PORT=$PORT \
    NODE_ENV=production
RUN npm run build

############################################
# Stage 2b — dev (hot-reload; used by docker-compose.dev.yml)
# Source is bind-mounted at runtime; the compose runs `next dev` with polling.
# NEXT_PUBLIC_* are read at runtime in dev (not baked), so no build ARGs here.
############################################
FROM node:20-bookworm-slim AS dev
WORKDIR /app
RUN npm install -g npm@11.15.0
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev"]

############################################
# Stage 3 — runtime (standalone server)
############################################
FROM node:20-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Standalone output bundles a minimal server + traced node_modules.
# static assets and /public are NOT included automatically — copy them.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public

RUN chown -R node:node /app
USER node

EXPOSE 3000

# The login page returns 200 once the server is ready.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=5 \
  CMD node -e "require('http').get('http://127.0.0.1:'+(process.env.PORT||3000)+'/auth/login',r=>process.exit(r.statusCode<500?0:1)).on('error',()=>process.exit(1))"

CMD ["node", "server.js"]
