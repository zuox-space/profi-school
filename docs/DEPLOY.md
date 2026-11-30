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

## 4. Постоянное хранилище для картинок (обязательно)

Приложение пишет файлы в два места:

| Что | Путь в контейнере | Кто читает |
|---|---|---|
| Фото наград, аватары, персонажи уровней | `/app/public/uploads` | отдаётся как `/uploads/...` |
| Фото-подтверждения выполнения (приватные) | `/app/storage/proofs` | только через `/api/proofs/...` с проверкой прав |

Без volume всё это исчезнет при пересборке контейнера.

### Как добавить volume в Dokploy (по шагам)

1. Откройте приложение → вкладка **Advanced** (или **Mounts** в новых версиях).
2. Раздел **Mounts** → **Add Mount**.
3. Заполните:

   | Поле | Значение |
   |---|---|
   | Type | **Volume** |
   | Name | `kurpoints_uploads` |
   | Mount Path | `/app/public/uploads` |

4. **Add Mount** ещё раз для приватных фото:

   | Поле | Значение |
   |---|---|
   | Type | **Volume** |
   | Name | `kurpoints_storage` |
   | Mount Path | `/app/storage` |

5. Нажмите **Save**, затем **Deploy** (volume подключается только при пересоздании контейнера).

> В Dokploy на Docker Swarm тома создаются как именованные (`kurpoints_uploads`), путь на хосте искать не нужно. На обычном Docker те же имена будут томами `kurpoints_uploads` и `kurpoints_storage`.
> Если хочется складывать файлы в конкретную папку сервера, используйте Type = **Bind** и путь на хосте, например `/etc/kurpoints/uploads` и `/etc/kurpoints/proofs` — но тогда папки надо создать заранее и дать права пользователю `nextjs` (uid 1000): `chown -R 1000:1000 /etc/kurpoints`.

При старте контейнер сам создаёт недостающие подпапки и, если том пустой, копирует туда демо-картинки из образа (`/app/demo-uploads`) — витрина и загруженные фото наград будут выглядеть как на демо.

### Проверка, что volume работает

1. Загрузите фото награды в админке (Маркетплейс → карандаш → фото).
2. В Dokploy: контейнер → **Terminal** (или на сервере `docker exec -it <container> ls /app/public/uploads`) — файл должен быть виден.
3. Сделайте **Redeploy** и обновите страницу: картинка должна остаться.

## 4b. Вариант с S3 (MinIO) вместо volume

Если файлы должны жить вне сервера приложения, поднимите S3-совместимое хранилище прямо в Dokploy.

### Шаги

1. **Create → Database → MinIO** (или **Create → Service → MinIO**, зависит от версии Dokploy).
   - порт API `9000`, консоль `9001`;
   - задайте `MINIO_ROOT_USER` и `MINIO_ROOT_PASSWORD`;
   - создайте домен для консоли, например `minio.school1298.ru` (порт 9001).
2. Войдите в консоль MinIO → **Buckets → Create bucket** → `kurpoints`.
3. Создайте ключ доступа: **Access Keys → Create access key** — сохраните `Access Key` и `Secret Key`.
4. В приложении (Dokploy → Environment) добавьте:

   ```
   S3_ENDPOINT=https://s3.school1298.ru
   S3_REGION=us-east-1
   S3_BUCKET=kurpoints
   S3_ACCESS_KEY=<ключ>
   S3_SECRET_KEY=<секрет>
   S3_FORCE_PATH_STYLE=true
   ```

5. Домен для S3: в MinIO-сервисе добавьте domain на порт `9000` (например `s3.school1298.ru`) — он попадёт в ссылки на картинки.

> ⚠️ Сейчас в коде файлы пишутся на диск (`src/lib/uploads.ts`), а приватные подтверждения отдаются через `/api/proofs/[name]` из `storage/proofs`. Чтобы заработал S3, нужен адаптер: хранить объект в бакете, а ссылку в БД держать в виде `s3://kurpoints/...` или выдавать presigned URL. Это отдельная доработка (~0.5–1 день с тестами) — скажите, и я её сделаю: `saveUploadedImage/saveProofImage` переключатся на S3 при наличии `S3_ENDPOINT`, а `/api/proofs` будет отдавать presigned-редирект.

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
