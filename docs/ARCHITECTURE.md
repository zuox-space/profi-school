# Архитектура «Школьные дела» (kurpoints)

## 1. Обзор

**Домен.** Школьная экономика добрых дел: школа публикует задания, ученики откликаются, выполняют и подтверждают выполнение фото, куратор проверяет и начисляет курпоинты. Заработанные курпоинты тратятся в маркетплейсе наград. Отдельно есть поддержка (чат «ученик ↔ куратор»), уведомления, рейтинги и отчёты.

**Акторы.**
| Роль | Что делает |
|---|---|
| Гость | видит лендинг, подаёт заявку на регистрацию, входит |
| Ученик | откликается, прикладывает фото, отправляет на проверку, обменивает курпоинты, читает рейтинг |
| Куратор | создаёт задания, назначает, проверяет, начисляет/штрафует, ведёт награды, выдаёт коды, отвечает в поддержке, смотрит отчёты |
| Администратор | всё, что куратор + пользователи, роли, блокировки, категории, уровни, ставки |

**Сценарий 1 — ученик зарабатывает курпоинты.** Открывает «Задания школы», фильтрует, откликается с вопросом → куратор назначает → ученик выполняет, загружает фото и нажимает «Отправить на проверку» → куратор видит статус «На проверке» и засчитывает → в журнале появляется `ACCRUAL`, баланс и уровень обновляются, ученик получает уведомление.

**Сценарий 2 — куратор закрывает неделю.** Разбирает отклики (видит надёжность ученика), отмечает невыполненные (−10 % штраф), смотрит отчёт по школе, выдаёт награды по кодам.

**Сценарий 3 — ученик тратит курпоинты.** Маркетплейс → карточка награды (модалка с полным описанием) → обмен с подтверждением → атомарное списание, уникальный код, награда в «Мои награды».

## 2. C4

### Context

```
[Ученик / Куратор / Админ]
        │ HTTPS (cookies kp_session, kp_refresh)
        ▼
[Next.js приложение «Школьные дела»] ──► [PostgreSQL 16]
        │                                   (Prisma)
        ├──► [Файловое хранилище]  public/uploads (награды, аватары)
        │                          storage/proofs (подтверждения, только через /api/proofs)
        └──► [Мессенджер MAX] (опционально: вход через initData)
```

### Container

```
┌───────────────────────────── Next.js 14 (App Router) ─────────────────────────────┐
│  Server Components (страницы)      Server Actions (мутации)     Route handlers     │
│  middleware.ts — гейт по JWT       app/actions/*.ts             app/api/{auth,     │
│  (access 15 мин / refresh 30 дн)   (tasks, admin, social, …)     stats,proofs}     │
│                                                                                    │
│  Client Components: диалоги/модалки, кроппер, загрузка фото, тосты, LiveRefresh    │
└────────────────────────────────────────────────────────────────────────────────────┘
                    │ Prisma Client                         │ fs (uploads, proofs)
                    ▼                                       ▼
              [PostgreSQL 16]                        [локальные файлы]
```

### Component

```
src/lib/
  auth.ts        — JWT (jose), bcrypt, cookies, rotateSession, getCurrentUser (всегда из БД)
  session.ts     — requireUser / requireAdmin / requireVerifier / requireStudent
  roles.ts       — матрица прав: isStaff, canIssue, canManageTasks, canVerify, isAdmin
  services/points.ts — деньги: spendPoints, accrueForApplication, chargePenalty
  levels-core.ts — чистая математика уровней (тестируется без БД)
  levels.ts      — уровни из БД (+ кэш запроса)
  tasks.ts       — лейблы статусов, свободные слоты
  uploads.ts     — сохранение картинок (public) и подтверждений (private)
  rate-limit.ts  — лимиты входа и сообщений
  flash.ts       — человеческие тексты для тостов
  analytics.ts   — track(event, props)
```

## 3. ER-диаграмма

```mermaid
erDiagram
  USER ||--o{ TASKAPPLICATION : "отклики"
  USER ||--o{ TRANSACTION : "журнал"
  USER ||--o{ REDEMPTION : "обмены"
  USER ||--o{ NOTIFICATION : "уведомления"
  USER ||--o{ SUPPORTTHREAD : "поддержка"
  SUPPORTTHREAD ||--o{ SUPPORTMESSAGE : "сообщения"
  TASK ||--o{ TASKAPPLICATION : "заявки"
  TASK ||--o{ TASKMESSAGE : ""
  TASKAPPLICATION ||--o{ TASKMESSAGE : "чат задания"
  TASKAPPLICATION ||--o{ TRANSACTION : "начисление"
  CATEGORY ||--o{ TASK : "категория"
  AWARD ||--o{ REDEMPTION : "покупки"
  REDEMPTION ||--o| TRANSACTION : "списание"
  LEVEL ||--o{ USER : "уровень (по totalEarned)"
  LEVEL ||--o{ LEVELCHARACTER : "фото персонажей"
```

Ключевые инварианты (БД):
- `TaskApplication @@unique([taskId, studentId])` — один отклик на задание;
- `transaction_accrual_once` — уникальный индекс `Transaction(applicationId) WHERE type='ACCRUAL'`;
- `transaction_redemption_once` — одна транзакция на покупку;
- `redemption_code_unique` — код получения уникален;
- CHECK: `User.balance >= 0`, `User.totalEarned >= 0`, `Award.price >= 0`, `Award.stock >= 0`, `Task.points >= 0`, `Task.slots > 0`, `Transaction.amount <> 0`.

## 4. Sequence

### 4.1 Вход

```
Браузер → POST /login (server action)
  zod-валидация → rateLimit(ip, email) → prisma.user.findUnique
  → bcrypt.compare → status ACTIVE? → createSession (JWT pair в httpOnly cookies)
  → redirect /dashboard
Дальше каждый запрос: middleware проверяет подпись access (15 мин),
  при истечении — refresh-токен превращается в новую пару.
Серверные страницы и экшены дополнительно вызывают getCurrentUser() (роль и статус из БД).
```

### 4.2 Задание → проверка → начисление

```
Ученик: submitForReviewAction
  ✓ статус APPROVED, файл ≤6 МБ, image/*
  ✓ saveProofImage → storage/proofs/<uuid>.jpg
  → TaskApplication(status=SUBMITTED, proofUrl)
  → уведомление кураторам
Куратор: completeApplicationAction
  $transaction:
    accrueForApplication(tx):
      UPDATE TaskApplication SET COMPLETED WHERE id=? AND status IN (APPROVED,SUBMITTED)  ← атомарная проверка
      UPDATE User SET balance+=points, totalEarned+=points
      UPDATE User SET level=… (из таблицы Level)
      INSERT Transaction(ACCRUAL, unique applicationId)
    INSERT AuditLog(TASK_COMPLETED)
  → сообщение в чат → revalidate → тост
```

### 4.3 Магазин

```
redeemAction:
  проверка награды (active, stock>0, price)
  $transaction:
    UPDATE User SET balance-=price WHERE id=? AND balance>=price   ← атомарное списание
    UPDATE Award SET stock-=1 WHERE id=? AND stock>0
    INSERT Redemption(code) + Transaction(SPEND) + AuditLog
  отказ → редирект с кодом ошибки → тост «Недостаточно курпоинтов»
```

### 4.4 Чат

Транспорт — Server Action + чтение в Server Component. «Лёгкий realtime»: клиентский `LiveRefresh` раз в 5 секунд вызывает `router.refresh()`, пока вкладка активна; при скрытой вкладке запросов нет. Rate limit 12 сообщений/мин на пользователя. Полноценный SSE/WebSocket — в плане после презентации (см. `docs/UX_AUDIT.md`, риски).

## 5. Слои

| Слой | Где | Замечание |
|---|---|---|
| presentation | `src/app/**/page.tsx`, `src/components/*` | Server Components + точечные клиентские |
| actions (контроллеры) | `src/app/actions/*.ts` | валидация входа, проверка роли, вызов сервисов, редирект |
| services | `src/lib/services/points.ts`, `src/lib/session.ts`, `src/lib/roles.ts` | деньги и доступ — единственная точка |
| data access | Prisma (`src/lib/db.ts`) | прямые запросы из экшенов/страниц для чтения |
| db | PostgreSQL | инварианты в `prisma/constraints.sql` |

Деньги вынесены в сервис (было: логика внутри экшенов) — это позволило покрыть их тестами и убрать гонки. Остальные чтения по-прежнему идут из страниц напрямую: для текущего размера это оправдано, но при росте стоит вынести в `services/`.

## 6. ADR

**ADR-1. Свой JWT вместо NextAuth.** Пароли — bcryptjs, токены — `jose` (HS256), пара access(15 мин)/refresh(30 дн) в httpOnly+SameSite=Lax cookies. Плюсы: нет внешней зависимости, полный контроль над ролями и статусами, роли всегда читаются из БД. Минусы: rate limit и CSRF-защиту пришлось делать самим; нет OAuth-провайдеров.

**ADR-2. Деньги — целые числа курпоинтов, не копейки.** 1 КП = 1 единица, дробных значений нет. Все операции — `Int`, инварианты в БД, журнал `Transaction.balanceAfter` как аудит-след (иммутабельный).

**ADR-3. Чат без WebSocket.** Next.js на одном инстансе + школьная нагрузка → SSE/сокеты избыточны на этом этапе. Выбран `router.refresh()` каждые 5 с (осознанный компромисс: задержка до 5 секунд, зато ноль инфраструктуры). При росте — SSE-эндпоинт `/api/chat/stream` (описан в плане, не реализован).

**ADR-4. Файлы — на диске.** Награды и аватары в `public/uploads` (публично), подтверждения выполнения — в `storage/proofs` и только через авторизованный `/api/proofs/[name]`. В продакшене — S3 с presigned URL (интерфейс `saveUploadedImage`/`saveProofImage` сохраняется).

**ADR-5. Rate limit в памяти процесса.** Достаточно для одного инстанса; при горизонтальном масштабировании заменяется на Redis — меняется только тело `rateLimit()`.

## 7. Риски и техдолг

| Риск | Оценка | Что делать |
|---|---|---|
| Rate limit в памяти (сбрасывается при рестарте, не общий для инстансов) | Medium | Redis/Upstash перед публичным запуском с нагрузкой |
| Нет E2E в CI (Playwright), только скрипты на puppeteer | Medium | Перенести `scripts/e2e.mjs` в Playwright, добавить в CI |
| Чат с задержкой до 5 с | Low | SSE при появлении требований к мгновенности |
| Легаси-модель `Deed` рядом с `Task` | Low | Удалить после миграции отчётов |
| Нет экспорта/удаления данных ученика | Medium (152-ФЗ) | Экран «Скачать мои данные» + soft-delete аккаунта |
| Дубли `levelFor` в `lib/points.ts` | Low | Перевести все вызовы на `levels-core`/`getLevels` |
| Файлы на локальном диске | Medium | S3 + бэкапы |
| `next 14.2.21` не последний патч | Medium | Обновление в отдельной ветке с прогоном тестов |
