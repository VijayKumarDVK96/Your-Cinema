##################################################
# Stage 1: Builder – compile TypeScript
##################################################
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src

RUN npm run build

##################################################
# Stage 2: Production dependencies only
##################################################
FROM node:20-alpine AS deps

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund && \
    npm cache clean --force

##################################################
# Stage 3: Lean Production image
##################################################
FROM node:20-alpine AS production

WORKDIR /app

ENV NODE_ENV=production

# Install ffmpeg & ffprobe for media probing and dynamic video remuxing/transcoding
RUN apk add --no-cache ffmpeg

# Copy prod dependencies, compiled dist, and SQL migrations from previous stages
COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src/db/migrations ./dist/db/migrations
COPY package.json ./

# Subtitle extraction writes files at runtime while the app runs as node.
RUN mkdir -p /app/cache/subtitles && chown -R node:node /app/cache

# Run with non-root user
USER node

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD wget -qO- http://localhost:5000/api/health || exit 1

CMD ["node", "dist/server.js"]
