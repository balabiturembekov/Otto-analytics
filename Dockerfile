# Используем официальный Node.js образ
FROM node:20-alpine AS base

# Устанавливаем зависимости только если нужно
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Копируем файлы зависимостей
COPY package.json package-lock.json* ./

# Устанавливаем зависимости
RUN npm ci

# Копируем исходный код
COPY . .

# Собираем приложение
RUN npm run build

# Production образ
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
# Отключаем telemetry Next.js
ENV NEXT_TELEMETRY_DISABLED=1

# Устанавливаем wget для healthcheck
RUN apk add --no-cache wget

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Копируем только необходимые файлы из standalone сборки
COPY --from=base --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=base --chown=nextjs:nodejs /app/.next/static ./.next/static
# Создаем пустую директорию public (если её нет в проекте)
# Если в проекте есть public директория, раскомментируйте следующую строку:
# COPY --from=base --chown=nextjs:nodejs /app/public ./public
RUN mkdir -p ./public

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

CMD ["node", "server.js"]

