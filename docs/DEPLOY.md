# Деплой на Dokploy

Короткая инструкция: как поднять приложение «Школьные дела» на своём сервере с Dokploy.

## 1. Что нужно

- сервер с установленным **Dokploy** и доступом к нему по HTTPS;
- репозиторий проекта на GitHub/GitLab/Gitea (этот репозиторий);
- домен для приложения (например `kurpoints.school1298.ru`).

## 2. База данных

В Dokploy: **Create → Database → PostgreSQL 16**.

Скопируйте строку подключения вида:

```
postgresql://postgres:ПАРОЛЬ@kurpoints-db:5432/kurpoints?schema=public
```

> Внутренний хост базы в Dokploy — имя сервиса (`kurpoints-db`), а не `localhost`.

## 3. Приложение

**Create → Application** → вкладка **General**:

| Поле | Значение |
|---|---|
| Name | `kurpoints` |
| Source | GitHub / GitLab, выберите репозиторий и ветку |
| Build type | **Dockerfile** |
| Dockerfile path | `Dockerfile` |
| Port | `3000` |

**Environment** — добавьте переменные:

```
DATABASE_URL=postgresql://postgres:ПАРОЛЬ@kurpoints-db:5432/kurpoints?schema=public
AUTH_SECRET=<32+ случайных символов>
ADMIN_LOGIN=admin
ADMIN_PASSWORD=<пароль первого администратора>
NODE_ENV=production
MAX_BOT_TOKEN=<токен бота MAX, если нужен mini app>
```

Сгенерировать `AUTH_SECRET`:

```bash
node -e "console.log(crypto.randomUUID()+crypto.randomUUID())"
```

## 4. Постоянное хранилище для картинок

Загруженные фото (аватары, подтверждения выполнения, фото наград) лежат на диске.
Добавьте **Volume**:

```
Mount path: /app/public/uploads
```

Без тома все загруженные файлы исчезнут при пересборке контейнера.

## 5. Домен и HTTPS

**Domains** → Add domain → `kurpoints.school1298.ru`, включите **Let's Encrypt**, порт `3000`.

После первого деплоя проверьте:

```
https://kurpoints.school1298.ru/api/health
→ {"ok":true,"db":"up", ...}
```

## 6. Что делает контейнер при старте

`docker-entrypoint.sh`:

1. `prisma db push` — создаёт/обновляет схему в базе (повторяет попытки, пока база не поднимется);
2. `prisma db execute` c `prisma/constraints.sql` — CHECK-ограничения на баланс, остатки, суммы;
3. `node server.js` — запуск приложения.

Первый администратор создаётся автоматически при первом заходе на `/login` из `ADMIN_LOGIN` / `ADMIN_PASSWORD`.

## 7. Демо-данные (по желанию)

В Dokploy откройте **Terminal** приложения и выполните:

```bash
npx tsx prisma/seed.ts
```

Либо загрузите дамп с локальной машины:

```bash
pg_dump -Fc -d kurpoints > kurpoints.dump
# затем на сервере:
pg_restore -d kurpoints --clean --if-exists kurpoints.dump
```

## 8. Обновление

Dokploy пересоберёт контейнер по кнопке **Deploy** (или по вебхуку из Git). Миграции применяются автоматически на старте.

## Переменные окружения — полный список

| Переменная | Обязательна | Назначение |
|---|---|---|
| `DATABASE_URL` | да | строка подключения PostgreSQL |
| `AUTH_SECRET` | да | подпись JWT-сессий |
| `ADMIN_LOGIN` / `ADMIN_PASSWORD` | да (первый запуск) | создание первого администратора |
| `MAX_BOT_TOKEN` | нет | mini app в мессенджере MAX |
| `NODE_ENV` | да | `production` |
| `PORT` | нет | по умолчанию `3000` |
