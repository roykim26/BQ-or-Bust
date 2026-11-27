# ---------- Stage 1: build the React client ----------
FROM node:22-alpine AS client-build
WORKDIR /app

COPY package.json package-lock.json ./
COPY client/package.json ./client/package.json
COPY server/package.json ./server/package.json

RUN npm ci --workspace client --include-workspace-root

COPY client ./client
RUN npm run build --workspace client

# ---------- Stage 2: build the Fastify server ----------
FROM node:22-alpine AS server-build

# better-sqlite3 has no musl prebuild, so Alpine compiles it from source.
RUN apk add --no-cache python3 make g++

WORKDIR /app

COPY package.json package-lock.json ./
COPY client/package.json ./client/package.json
COPY server/package.json ./server/package.json

RUN npm ci --workspace server --include-workspace-root

COPY server ./server
RUN npm run build --workspace server \
  && npm prune --omit=dev \
  && mkdir -p /app/server/node_modules

# ---------- Stage 3: runtime ----------
FROM node:22-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    DB_PATH=/app/data/bqorbust.db

COPY --from=server-build /app/node_modules ./node_modules
COPY --from=server-build /app/server/node_modules ./server/node_modules
COPY --from=server-build /app/server/dist ./server/dist
COPY --from=server-build /app/server/package.json ./server/package.json
COPY --from=client-build /app/client/dist ./client/dist

RUN mkdir -p /app/data && chown -R node:node /app/data

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health > /dev/null || exit 1

CMD ["node", "server/dist/index.js"]
