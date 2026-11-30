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

Приложение пишет файлы в `storage` (внутри контейнера `/app/storage`):

| Что | Путь | Как отдаётся |
|---|---|---|
| Фото наград, аватары, персонажи уровней | `/app/storage/uploads` | через `/api/files/...` (наш роут) |
| Фото-подтверждения выполнения (приватные) | `/app/storage/proofs` | через `/api/proofs/...` с проверкой прав |

> Почему не `public/uploads`: в Docker-сборке Next отдаёт только те файлы `public`, которые попали в образ. Файлы, загруженные после сборки, из `public` не раздаются — поэтому публичные картинки теперь лежат в `storage` и отдаются роутом `/api/files/[name]`.
> Старые ссылки вида `/uploads/...` из демо-данных продолжают работать: файлы запечены в образ.

### Как добавить volume в Dokploy (по шагам)

1. Приложение → вкладка **Advanced** (в новых версиях — блок **Mounts**).
2. **Mounts → Add Mount**:

   | Поле | Значение |
   |---|---|
   | Type | **Volume** |
   | Name | `kurpoints_storage` |
   | Mount Path | `/app/storage` |

3. **Save → Deploy** (том подключается при пересоздании контейнера).

Один том на `/app/storage` покрывает и публичные картинки, и приватные подтверждения.
Если у вас уже был создан том на `/app/public/uploads` — он больше не обязателен: либо удалите его, либо оставьте (там остаются только демо-файлы из образа).

Bind-вариант: Type `Bind`, хост-путь `/etc/kurpoints/storage` → `/app/storage`. Права: `mkdir -p /etc/kurpoints/storage && chown -R 1000:1000 /etc/kurpoints` (в контейнере приложение работает под uid 1000).

При первом запуске entrypoint сам создаёт подпапки `uploads` и `proofs`.

### Проверка

1. Админка → Маркетплейс → карандаш на награде → загрузите фото → **Сохранить**.
2. В Dokploy откройте Terminal контейнера: `ls -la /app/storage/uploads` — файл должен быть.
3. Ссылка в браузере будет вида `/api/files/<uuid>.jpg` → `200`.
4. Сделайте **Redeploy** — картинка должна сохраниться.

## 4b. Вариант с S3 (MinIO) вместо volume

Если файлы нужны вне сервера приложения, поднимите MinIO в Dokploy.

### Шаги

1. **Create → Database/Service → MinIO** (в разных версиях Dokploy — «Database» или «Service»).
   - API-порт `9000`, консоль `9001`;
   - задайте `MINIO_ROOT_USER` и `MINIO_ROOT_PASSWORD`;
   - добавьте домен для консоли (порт 9001) и для API (порт 9000).
2. Консоль MinIO → **Buckets → Create bucket** → `kurpoints`.
3. **Access Keys → Create access key** — сохраните ключ и секрет.
4. Переменные приложения:

   ```
   S3_ENDPOINT=https://s3.school1298.ru
   S3_REGION=us-east-1
   S3_BUCKET=kurpoints
   S3_ACCESS_KEY=<ключ>
   S3_SECRET_KEY=<секрет>
   S3_FORCE_PATH_STYLE=true
   ```

5. После включения S3 volume можно не монтировать.

> ⚠️ Сейчас код пишет на диск (`src/lib/uploads.ts`). Для S3 нужен адаптер: `saveUploadedImage`/`saveProofImage` пишут в бакет, а `/api/files` и `/api/proofs` либо стримят объект, либо отдают presigned-редирект. Объём работ — около полудня с тестами; при отсутствии `S3_ENDPOINT` всё продолжит работать на диске, так что переключение безопасное.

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

## 6b. Демонстрационные задания

Набор из 15 заданий для показа руководству: разные категории, суммы 80–300 КП,
условия входа, форматы фото, «горячие» заказы и одно архивное для истории.

```bash
# локально / на тестовом стенде
pnpm seed:demo

# прод (в контейнере нет tsx): сначала SQL, затем применяем его в базе
pnpm seed:demo:sql > /tmp/demo-tasks.sql
docker cp /tmp/demo-tasks.sql <postgres-контейнер>:/tmp/demo-tasks.sql
docker exec <postgres-контейнер> psql -U postgres -d profischool -f /tmp/demo-tasks.sql
```

Сидирование идемпотентное: задания ищутся по названию и повторно не создаются.
Данные лежат в `prisma/demo-tasks.ts`.

## 7. Начальное наполнение (уровни, категории, награды)

В приложении есть идемпотентный эндпоинт, который создаёт базовые справочники — как в дев-среде:

- 5 уровней: Новичок (0) → Помощник (1000) → Организатор (3000) → Амбассадор (9000) → Легенда школы (27000);
- 6 категорий: Добрые дела, Помощь школе, Спорт, Творчество, Учёба, Экология;
- 4 награды: брелок (200 КП), блокнот и ручки (250), блокнот «Движение первых» (250), кружка (300);
- персонажи уровней для классов 1–3 / 4–6 / 7–11.

1. В Dokploy → приложение → **Environment** добавьте:

   ```
   SEED_TOKEN=<любая случайная строка>
   ```

2. Выполните (можно с любого компьютера):

   ```bash
   curl -X POST https://profi1298.educrm.space/api/admin/seed-initial \
     -H "x-seed-token: <ваш SEED_TOKEN>"
   ```

   Ответ: `{"ok":true,"created":{...},"totals":{"levels":5,"categories":6,"awards":4,"characters":12}}`.
   Повторный вызов ничего не дублирует — уже существующие записи пропускаются.

> Задания и учеников эндпоинт не создаёт: это только справочники. Для полного демо-набора (задания, тестовые пользователи, отклики) используйте `pnpm seed` локально или загрузите дамп БД.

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
