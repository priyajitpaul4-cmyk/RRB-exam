# syntax=docker/dockerfile:1
# ─────────────────────────────────────────────────────────────────────────────
# RailPrep Nexus — production image
#
# Why Docker: the app is a full-stack Next.js 15 server (37 API routes,
# better-sqlite3, auth, PDF uploads, AI proxy). GitHub Pages cannot run any of
# that. This image runs `next start` on any Node-capable host (Railway, Render,
# Fly.io, Docker VPS) with the SQLite database persisted on a mounted volume
# at /app/data.
#
# Build:  docker build -t railprep-nexus .
# Run:    docker run -p 3000:3000 -e SESSION_SECRET=... -v railprep-data:/app/data railprep-nexus
# ─────────────────────────────────────────────────────────────────────────────

# ── Stage 1: dependencies (same distro as runtime → compatible native ABI) ──
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ── Stage 2: seed the question bank + run the production build ──────────────
FROM deps AS build
COPY . .
ARG NEXT_PUBLIC_SITE_URL=""
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL} \
    NEXT_TELEMETRY_DISABLED=1
# --no-admin: never bake an admin account (or any credential) into image layers.
RUN npm run seed -- --no-admin && npm run build

# ── Stage 3: runtime ────────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/package-lock.json ./package-lock.json
COPY --from=build /app/.next ./.next
COPY --from=build /app/next.config.mjs ./next.config.mjs
COPY public ./public
COPY scripts ./scripts
COPY src ./src
# Pristine seed database + extracted PYQ JSON/figures. The entrypoint hydrates
# /app/data from here on first boot (so a fresh persistent volume starts with
# the full 4,100-question bank instead of an empty database).
COPY --from=build /app/data /app/data-seed
COPY docker-entrypoint.sh /app/docker-entrypoint.sh
RUN chmod +x /app/docker-entrypoint.sh

EXPOSE 3000

# /api/meta returns filter metadata + bank counts when the DB is reachable.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/meta').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["/app/docker-entrypoint.sh"]
