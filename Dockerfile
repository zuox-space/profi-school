# syntax=docker/dockerfile:1

# ---------- базовый образ ----------
FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat openssl
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@11.7.0 --activate
WORKDIR /app

# ---------- зависимости ----------
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY prisma ./prisma
# prisma generate нужен уже на этапе зависимостей (postinstall)
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public"
RUN pnpm install --frozen-lockfile

# ---------- сборка ----------
FROM base AS builder
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_OUTPUT=standalone
# на этапе сборки база не нужна: все страницы динамические
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public"
ENV AUTH_SECRET="build-time-placeholder-secret"
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm build

# ---------- рантайм ----------
FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup -S nodejs && adduser -S nextjs -G nodejs

# standalone-сборка Next.js
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# демо-картинки: ими наполняется пустой volume при первом запуске
COPY --from=builder --chown=nextjs:nodejs /app/public/uploads ./demo-uploads

# схема и ограничения БД + сам Prisma CLI для db push на старте
COPY --from=builder /app/prisma ./prisma
RUN npm i -g prisma@6.1.0 --no-fund --no-audit \
    && mkdir -p /app/public/uploads/avatars /app/public/uploads/proofs /app/storage/proofs /app/storage/uploads \
    && touch /app/public/uploads/.keep /app/storage/proofs/.keep /app/storage/uploads/.keep \
    && chown -R nextjs:nodejs /app/public/uploads /app/storage /app/demo-uploads

COPY --chmod=755 docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

USER nextjs
EXPOSE 3000

ENTRYPOINT ["docker-entrypoint.sh"]
