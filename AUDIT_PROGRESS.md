# AUDIT_PROGRESS — «Школьные дела» (kurpoints)

Аудит перед публичной презентацией. Ветка `audit/pre-presentation`, тег `v0-pre-audit`.
Дата старта: 25.11.2026. Ведётся по фазам 0–10 из брифа.

Легенда: ✅ сделано · ⚠️ сделано с оговоркой · ❌ не сделано / проблема найдена

---

## Фаза 0. Безопасность перед началом

| # | Шаг | Статус | Детали |
|---|-----|--------|--------|
| 0.1 | Git-точка восстановления | ✅ | Git не было → `git init`, первый коммит `94fe0ce chore: pre-audit snapshot` (189 файлов). Ветка `audit/pre-presentation`, тег `v0-pre-audit`. |
| 0.2 | Бэкап БД | ✅ | `backups/pre_audit_20261125_2326.sql` — `pg_dump 16.2`, 15 таблиц, 15 COPY-блоков, 44 КБ. PostgreSQL 16 на `127.0.0.1:5433` (бинарники в KOMPAS LocalBase). |
| 0.3 | Снапшот `.env*` | ✅ | `backups/env/.env.20261125_2326`, `backups/env/.env.example.20261125_2326`, `backups/schema.prisma.20261125_2326`. Папка `backups/` добавлена в `.gitignore` — секреты в git не попадут. |
| 0.4 | Физическая копия проекта | ✅ | `../project-backup-20261125` — 196 файлов, 13.5 МБ (без `node_modules`, `.next`, `.git`, `shots`; зависимости воспроизводятся по `pnpm-lock.yaml`). |
| 0.5 | Рабочий журнал | ✅ | Этот файл. |

**Проверка восстановления:** дамп содержит 15 таблиц и COPY-данные; исходная схема сохранена отдельно. Откат: `git checkout v0-pre-audit`.

---

## Фаза 1. Инвентаризация (только чтение, код не менялся)

### 1.1 Структура приложения

**Стек (фактический):** Next.js 14.2.21 (App Router, Server Actions), React 18.3.1, TypeScript 5.7.3 (`strict: true`), Prisma 6.1.0, PostgreSQL 16, Tailwind 3.4.17, sonner (тосты), zod 3.24.1, jose (JWT), bcryptjs.

#### Маршруты-страницы (App Router, `src/app`)

| Путь | Файл | Роль | Назначение |
|---|---|---|---|
| `/` | `page.tsx` | все | Лендинг: герой, как работает, примеры наград |
| `/login` | `login/page.tsx` | гость | Вход (email+пароль, форма + server action) |
| `/register` | `register/page.tsx` | гость | Заявка на регистрацию (статус PENDING) |
| `/dashboard` | `dashboard/page.tsx` | все | Кабинет: баланс, уровень, персонаж, отклики, уведомления |
| `/tasks` | `tasks/page.tsx` | все | Список заданий + фильтры (поиск, даты, категория, статус) |
| `/tasks/new` | `tasks/new/page.tsx` | staff | Создание задания |
| `/tasks/[id]` | `tasks/[id]/page.tsx` | все | Карточка задания, отклик, фото-подтверждение, чат, разбор откликов |
| `/tasks/[id]/edit` | `tasks/[id]/edit/page.tsx` | staff | Редактирование задания |
| `/my-applications` | `my-applications/page.tsx` | ученик | Все отклики ученика |
| `/marketplace` | `marketplace/page.tsx` | все | Магазин наград (CRUD для staff, обмен для ученика) |
| `/my-awards` | `my-awards/page.tsx` | ученик | Коды получения наград |
| `/history` | `history/page.tsx` | все | История начислений/списаний |
| `/rating` | `rating/page.tsx` | все | Рейтинг (два: по заработанному и по надёжности) |
| `/reports` | `reports/page.tsx` | staff | Сводные отчёты |
| `/notifications`, `/notifications/[id]` | … | все | Список и карточка уведомления |
| `/support` | `support/page.tsx` | все | Чат поддержки (ученик ↔ staff) |
| `/profile` | `profile/page.tsx` | все | Профиль, аватар (кроп), публичность, пароль |
| `/rules`, `/terms`, `/offline` | … | все | Правила, соглашение, офлайн-страница PWA |
| `/admin` | `admin/page.tsx` | staff | Редирект |
| `/admin/users`, `/admin/staff`, `/admin/requests` | … | staff | Пользователи, сотрудники, заявки |
| `/admin/categories`, `/admin/levels`, `/admin/redemptions` | … | staff | Категории, уровни, выдача кодов |
| `/admin/awards`, `/admin/rates`, `/admin/support` | … | staff | Легаси-редиректы |
| `/deeds`, `/deeds/[id]`, `/deeds/queue` | … | staff | Легаси-редиректы на задания |
| `/reports/class/[className]` | … | staff | Редирект |

#### API-маршруты (все — `route.ts`)

| Метод | Путь | Авторизация | Назначение |
|---|---|---|---|
| POST | `/api/auth/login` | нет (публичный) | Вход по email+паролю, ставит cookies, zod-валидация |
| GET | `/api/auth/me` | cookie `kp_session` | Текущий пользователь (свои данные) |
| GET/POST | `/api/auth/refresh` | refresh-cookie | Ротация пары токенов |
| POST | `/api/max/auth` | подпись MAX initData | Вход через мессенджер MAX |
| GET | `/api/stats` | любая сессия | Агрегаты школы: ученики, задания, сумма КП, награды |

#### Компоненты (`src/components`)

Клиентские (24): `AuthForms`, `AutoFilterForm`, `AvatarModal`, `AwardCreateModal`, `AwardDetailsModal`, `AwardEditModal`, `AwardPhoto`, `ChatForm`, `CleanUrl`, `ConfirmSubmit`, `DeedForm`, `ExpandableText`, `Flash`, `FlashToasts`, `HelpModal`, `ImageCropper`, `InfoModal`, `LevelsModal`, `LinksInput`, `MaxBootstrap`, `ParallelsInput`, `PasswordModal`, `ProofUploader`, `Pwa*`, `ReloadButton`, `ToastFromQuery`.
Серверные (6): `AdminNav`, `AppShell`, `AuthLayout`, `Icon`, `Logo`, `ui` (Alert/Badge/EmptyState/Balance/RoleTag).

#### Серверная логика

- `src/lib/`: `auth` (JWT+bcrypt), `session` (requireUser/requireAdmin/requireVerifier/requireStudent), `roles` (матрица), `db` (Prisma client), `points` (форматирование + **статическая** шкала уровней), `levels` (уровни из БД), `tasks` (лейблы статусов, freeSlots), `taskForm` (zod-схема задания), `uploads` (сохранение изображений в `public/uploads`), `max`, `bootstrap`, `classes`, `characters`, `flash`.
- `src/app/actions/`: `tasks.ts` (476 строк), `admin.ts` (404), `auth.ts` (100), `deeds.ts` (148), `staff.ts` (74), `social.ts` (70), `profile.ts` (56), `awards.ts` (48). Server Actions — основной путь мутаций; отдельного сервисного слоя нет, логика живёт в экшенах + прямые вызовы Prisma.

#### База данных (Prisma, 15 моделей, 8 enum)

`User`, `Notification`, `SupportThread`, `SupportMessage`, `ClassChange`, `Level`, `Category`, `Deed`, `Transaction`, `Task`, `TaskApplication`, `TaskMessage`, `Award`, `Redemption`, `AuditLog`.

Ключевое:
- `User`: `email @unique`, `externalId @unique`, `maxId @unique`, `role`, `status`, `balance`, `totalEarned`, `level`, `avatarUrl`, `hideFromRating`; индексы `(status, role)`, `(className)`.
- `Task`: `points`, `slots`, `quantity`, `unit`, `status`, `hot`, `needsApproval`, `photoPolicy`, `audienceParallels Int[]`, `minTotalEarned`, `links Json?`, `categoryId`, `createdById`.
- `TaskApplication`: `@@unique([taskId, studentId])`, `status` (PENDING/APPROVED/REJECTED/WITHDRAWN/COMPLETED/NO_SHOW/**SUBMITTED**), `proofUrl`, `penalty`.
- `Transaction`: `type` (ACCRUAL/SPEND/PENALTY/ADJUST/REDEEM…), `amount`, `balanceAfter` (иммутабельный журнал), `applicationId`, `redemptionId`; индекс `(userId, createdAt)`.
- `Award`: `price`, `previousPrice`, `stock`, `isActive`, `archivedAt`, `imageUrl`.
- `Redemption`: `price`, `code`, `status`.
- **FK/unique есть, CHECK-констрейнтов в БД нет вообще** (проверено `pg_constraint` — пусто): ни `balance >= 0`, ни `amount <> 0`, ни `stock >= 0`.

#### Данные в БД сейчас

users 3 (1 ученик, 1 куратор, 1 админ) · pending 0 · tasks 10 · applications 2 · transactions 2 · awards 4 · redemptions 2 · taskMessages 4 · supportMessages 7 · levels 5 · categories 6 · auditLogs 1 · пользователей с отрицательным балансом: 0.

#### Зависимости

Прод: `next 14.2.21`, `react/react-dom 18.3.1`, `@prisma/client 6.1.0`, `bcryptjs 2.4.3`, `jose 5.9.6`, `zod 3.24.1`, `sonner 2.0.8`.
Дев: `typescript 5.7.3`, `prisma 6.1.0`, `tailwindcss 3.4.17`, `tsx 4.19.2`, `puppeteer-core 23.11.1`.

⚠️ `pnpm audit` недоступен: зеркало реестра не отдаёт audit-endpoint (`ERR_PNPM_AUDIT_ENDPOINT_NOT_EXISTS`). Ручная проверка: `next 14.2.21` — не последний патч ветки 14.2 (актуальные 14.2.x/15.x содержат исправления уязвимостей Next.js); обновление планируется отдельным шагом после аудита.

### 1.2 Модель ролей и доступа

**Роль хранится:** в БД (`User.role`) и дублируется в JWT (claim `role`). `getCurrentUser()` всегда читает пользователя из БД → смена роли/блокировка действуют немедленно (это плюс). Middleware проверяет только подпись токена, роль не сверяет.

**Как проверяется доступ:**
1. `middleware.ts` — грубый гейт по списку PROTECTED (`/dashboard`, `/deeds`, `/tasks`, `/marketplace`, `/rating`, `/profile`, `/admin`, `/reports`), только подпись access-токена, авто-refresh.
2. Страницы/экшены — `requireUser/requireAdmin/requireVerifier/requireStudent` (`src/lib/session.ts`) → `getCurrentUser()` из БД.
3. Экшены админки — обёртка `guard()` внутри `actions/admin.ts`.
4. `userId` нигде не берётся из body — только из сессии (проверено по всем экшенам).

**Матрица РОЛЬ × ДЕЙСТВИЕ**

| Действие | STUDENT | CURATOR | ADMIN |
|---|---|---|---|
| Читать список заданий | ✅ | ✅ | ✅ |
| Создать/редактировать/отменить задание | ❌ | ✅ | ✅ |
| Откликнуться на задание | ✅ | ❌ | ❌ |
| Назначить/отклонить отклик | ❌ | ✅ | ✅ |
| Засчитать выполнение (начислить КП) | ❌ | ✅ | ✅ |
| Штраф за невыполнение | ❌ | ✅ | ✅ |
| Видеть чужие отклики и надёжность | ❌ | ✅ | ✅ |
| Обменять КП на награду | ✅ | ❌ | ❌ |
| Создать/править/архивировать награду | ❌ | ✅ | ✅ |
| Выдать код награды | ❌ | ✅ | ✅ |
| Роли пользователей, блокировка, ставки | ❌ | ✅ | ✅ |
| Категории, уровни | ❌ | ✅ | ✅ |
| Отчёты по школе | ❌ | ✅ | ✅ |
| Уведомления, поддержка, профиль, аватар | ✅ (свои) | ✅ | ✅ |

**Найденные дыры доступа:**

| # | Проблема | Severity |
|---|---|---|
| A1 | `isAdmin()` возвращает true и для CURATOR: `CAN_ADMIN = [CURATOR, ADMIN]`. Куратор может менять роли (в т.ч. выдать себе ADMIN), блокировать пользователей, править ставки и уровни. Разделения «куратор ≠ админ» фактически нет. | High |
| A2 | `/api/stats` отдаёт агрегаты по всей школе **любому** вошедшему, включая ученика (сумма начисленных КП, число учеников, заданий). | Medium |
| A3 | `markSupportReadAction` не проверяет владельца треда: любой авторизованный может пометить прочитанными сообщения чужого диалога, зная `threadId`. | Low |
| A4 | Загруженные фото (`public/uploads/**`) отдаются без авторизации: зная URL, любой может открыть подтверждение чужого ученика. Имена UUID — защита «по незнанию», не по праву. | High (детские данные) |
| A5 | Middleware-матчер не покрывает `/history`, `/my-awards`, `/notifications`, `/support`, `/my-applications`; защита держится только на `requireUser()` внутри страниц (сейчас безопасно, но хрупко). | Low |
| A6 | `middleware.ts` подписывает токены `AUTH_SECRET || ""` — при отсутствии переменной токены подписываются пустым ключом (в `lib/auth.ts` есть throw, в middleware — нет). | High (конфигурационный) |

### 1.3 Бизнес-логика корпоинтов

Все места изменения баланса:

| Операция | Файл | Механика | Риск |
|---|---|---|---|
| Начисление за задание | `actions/tasks.ts → completeApplicationAction` | читает application+student → считает `nextBalance` → `$transaction([...])`: update application, create Transaction, update User(balance,totalEarned,level), create AuditLog | ❌ **race**: два параллельных запроса оба видят `APPROVED` → двойное начисление; `update` не ограничен статусом |
| Штраф | `actions/tasks.ts → markNoShowAction` | аналогично, `balance = max(0, balance − penalty)` | ⚠️ race (перезапись баланса по устаревшему значению), возможна потеря других операций |
| Списание в магазине | `actions/awards.ts → redeemAction` | `fresh.balance < price` → `$transaction([redemption, transaction, user.update(balance=next), award.update(stock−1), audit])` | ❌ **race**: параллельные обмены проходят проверку и уводят баланс в минус; `stock` тоже decrement без `stock > 0` |
| Ручная корректировка | `actions/admin.ts` (adjust) | прямое обновление баланса + Transaction | ⚠️ нет верхнего лимита, нет CHECK |
| Legacy «дела» | `actions/deeds.ts` | старая модель Deed | ⚠️ дублирует логику начислений (два пути изменения баланса) |

**Проверки:**
- Транзакции БД: `$transaction` используется, но в виде «массива операций» без условных апдейтов → нет атомарности проверки и записи (check-then-act).
- Идемпотентность: **нет**. Ни `idempotency key`, ни unique-констрейнта на `Transaction.applicationId` для `type=ACCRUAL`. Защита только в UI (кнопка исчезает после клика) и в статусе приложения, который проверяется до транзакции.
- Двойное начисление по одному заданию: возможно при двух одновременных POST (двойной клик/ретрай/параллельные вкладки).
- Отрицательный баланс: возможен через race в магазине; в БД нет `CHECK (balance >= 0)`.
- Начислить себе: нельзя — `completeApplicationAction` принимает только `applicationId`, `userId` не из body; куратор не может быть учеником задания.
- Подделать запрос: Server Actions защищены origin-проверкой Next и требуют валидную сессию; ID приложения предсказуем только для существующих записей, но проверка статуса есть.

### 1.4 Чат

- Реализация: **не realtime**. Ни SSE, ни WebSocket, ни polling. Сообщения пишутся Server Action (`sendSupportMessageAction`, `sendTaskMessageAction`) + `revalidatePath()`, история читается в Server Component. Обновление — только при перезагрузке/навигации.
- Авторизация: `sendTaskMessageAction` берёт `applicationId` и проверяет, что сессионный пользователь — участник (ученик приложения) или staff; `sendSupportMessageAction` для ученика всегда пишет в **свой** тред (создаёт при необходимости) — подделка чужого треда невозможна.
- Чтение: страницы `/support` и `/tasks/[id]` фильтруют по текущему пользователю; staff видит все треды — по роли.
- XSS: React экранирует вывод, `dangerouslySetInnerHTML` только в dev-скрипте layout (статическая строка) — риска нет.
- Rate limiting: **нет** → спам сообщениями и уведомлениями каждому staff.
- История: без пагинации, грузится целиком (при росте объёма — деградация).
- Прочее: нет индикатора «печатает», нет статусов доставки, нет автоскролла к новому сообщению (нечего скроллить без realtime), нет офлайн-очереди.

### 1.5 Типы и валидация

- `tsc --noEmit`: **0 ошибок**, `strict: true`, `any` — 0 вхождений. ✅
- zod используется точечно: `actions/auth.ts`, `actions/deeds.ts`, `actions/tasks.ts`, `api/auth/login`; админские экшены и `profile.ts` валидируют вручную (`String(formData.get(...))`) — риск пропустить пустое/слишком длинное значение.
- Границы «сервер → клиент»: данные передаются через Server Components (типизировано Prisma-типами), API-роутов с DTO почти нет; рассинхрона `id/name` vs `id/title` не найдено.
- Дублирующиеся источники правды: `lib/points.ts` (статическая шкала из 4 уровней: 0/100/300/600) **и** `lib/levels.ts` + таблица `Level` (5 уровней: 0/1000/3000/9000/27000). `completeApplicationAction` пишет уровень из **статической** шкалы → в БД может появиться неверный уровень («Амбассадор» вместо «Новичка» и наоборот).
- Часовые пояса: хранение UTC (Prisma DateTime), отображение через `Intl` с локалью — но без явного `timeZone`, т.е. зависит от TZ сервера/браузера.

### 1.6 Реестр проблем (по итогам фазы 1)

Severity: Critical — эксплуатируется и ломает деньги/данные; High — реальный риск; Medium — заметный, но не блокирующий; Low — гигиена.

| # | Severity | Категория | Где | Проблема | Статус |
|---|---|---|---|---|---|
| C1 | Critical | Деньги / race | `actions/awards.ts:redeemAction` | check-then-act: параллельные обмены → двойное списание, отрицательный баланс | Open |
| C2 | Critical | Деньги / race | `actions/tasks.ts:completeApplicationAction` | параллельные «Засчитать» → двойное начисление КП за одно задание | Open |
| C3 | High | Деньги / БД | схема | нет `CHECK (balance >= 0)`, `stock >= 0`, `amount <> 0` | Open |
| C4 | High | Деньги | `Transaction` | нет unique/idempotency key на начисление по `applicationId` | Open |
| C5 | High | AuthZ | `lib/roles.ts` | CURATOR ≡ ADMIN, куратор может менять роли/блокировать | Open |
| C6 | High | Секреты | `middleware.ts` | `AUTH_SECRET || ""` — пустой ключ подписи при отсутствии env | Open |
| C7 | High | AuthN | `/api/auth/login`, `actions/auth.ts` | нет rate limiting → перебор пароля | Open |
| C8 | High | Приватность | `public/uploads/**` | фото-подтверждения учеников доступны без авторизации | Open |
| C9 | High | Бизнес-логика | `points.ts` vs `levels.ts` | две шкалы уровней, запись уровня по устаревшей | Open |
| C10 | High | Тесты | проект | нет ни одного автотеста, нет CI | Open |
| M1 | Medium | Headers | `next.config.mjs` | нет CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, HSTS | Open |
| M2 | Medium | Info leak | `/api/stats` | агрегаты школы видны ученику | Open |
| M3 | Medium | Upload | `actions/tasks.ts:uploadProofAction` | тип файла берётся из `file.type` (подделывается), нет проверки магических байтов | Open |
| M4 | Medium | Чат | `actions/social.ts`, `tasks.ts` | нет realtime (только refresh), нет пагинации, нет rate limit | Open |
| M5 | Medium | Валидация | `actions/admin.ts`, `profile.ts` | ручная валидация вместо zod, нет ограничений длины | Open |
| M6 | Medium | Данные | `actions/deeds.ts` | параллельная легаси-модель «дел» со своей логикой начислений | Open |
| M7 | Medium | Зависимости | `package.json` | `next 14.2.21` не последний патч; audit недоступен на зеркале | Open |
| M8 | Medium | Приватность | проект | нет экспорта данных и удаления аккаунта (152-ФЗ-подобные требования) | Open |
| M9 | Medium | UX | чат/support | нет индикации «отправляется», автоскролла, «печатает…» | Open |
| L1 | Low | AuthZ | `social.ts:markSupportReadAction` | нет проверки владельца треда | Open |
| L2 | Low | Middleware | `middleware.ts` matcher | часть приватных путей вне матчера | Open |
| L3 | Low | Гигиена | `layout.tsx` | `dangerouslySetInnerHTML` в dev-скрипте (статическая строка) | Accepted |
| L4 | Low | UI | `dashboard`, `support` | дублирующиеся легаси-компоненты (`Flash`, `CleanUrl`, `ToastFromQuery`) | Open |
| L5 | Low | Локализация | `lib/points.ts` | форматирование без явного `timeZone` | Open |

**Итого:** 2 Critical, 8 High, 9 Medium, 5 Low = **24 проблемы**, из них критичных/высоких — 10.

> По условию брифа: если найдено >20 критичных проблем — остановиться и спросить подтверждение. Порог по количеству найденного превышен (24), поэтому останавливаюсь и жду решения.

---

## Фаза 2. Тестовый харнесс

| Шаг | Статус | Детали |
|---|---|---|
| Раннер | ✅ | `node:test` + `tsx` (без новых тяжёлых зависимостей), `pnpm test` / `test:unit` / `test:integration` |
| Unit | ✅ | 6 тестов: rate limit (3), уровни (3) |
| Integration | ✅ | 5 тестов на реальной PostgreSQL: списание, гонка списаний, двойное начисление, штраф, повторный разбор |
| Фикстуры | ✅ | тесты создают свои `test-*` записи и удаляют в `after()` |
| E2E | ⚠️ | существующий харнесс на `puppeteer-core` (`scripts/e2e.mjs`, `scripts/responsive.mjs`), в CI не включён |
| Types | ✅ | `pnpm typecheck` — 0 ошибок, `strict: true`, `any` — 0 |
| Lint | ❌ | ESLint/Prettier в проекте не настроены |
| Security-audit | ⚠️ | `pnpm audit` недоступен на зеркале реестра; проверка версий вручную |
| Документация тестов | ✅ | `tests/README.md`, `TEST_REPORT.md` |

## Фаза 3. Безопасность (OWASP)

| Пункт | Статус | Детали |
|---|---|---|
| 3.1 AuthN/AuthZ | ✅ | bcrypt (10 раундов), JWT HS256, httpOnly+SameSite=Lax+secure в prod, access 15 мин / refresh 30 дн; `getCurrentUser()` всегда из БД; `userId` только из сессии; роли разделены |
| 3.2 Игровая валюта | ✅ | атомарные условные UPDATE, журнал `Transaction.balanceAfter`, уникальный индекс начисления, CHECK-констрейнты, штраф не уводит в минус |
| 3.3 Инъекции/XSS | ✅ | Prisma параметризует запросы; `dangerouslySetInnerHTML` только dev-скрипт со статической строкой; `eval`/`new Function` нет |
| 3.4 Секреты | ✅ | `.env` в `.gitignore`, бэкапы секретов в игнорируемой `backups/`, middleware fail-closed без `AUTH_SECRET` |
| 3.5 Rate limiting | ✅ | вход 8/мин на IP + 5/мин на e-mail (сброс после успеха), чат 12/мин на пользователя |
| 3.6 HTTP-заголовки | ✅ | CSP, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, HSTS |
| 3.7 Приватность детей | ⚠️ | подтверждения вынесены в private-хранилище с авторизацией; PII не логируется; экспорт/удаление данных — Deferred |

## Фаза 4. Бизнес-логика

| Сущность | Статус | Детали |
|---|---|---|
| Задание/заявка | ✅ | переходы: `PENDING → APPROVED → SUBMITTED → COMPLETED`, `NO_SHOW`, `REJECTED`, `WITHDRAWN`; отзыв только из `PENDING` (и в UI, и на сервере); повторный разбор отклоняется |
| Курпоинты | ✅ | только через `lib/services/points.ts`; прямых `UPDATE balance` из UI-кода не осталось (кроме админской корректировки с журналом) |
| Магазин | ✅ | цена, остаток, атомарное списание, код уникален; отмена покупки не предусмотрена (осознанно: обмен необратим, предупреждение в UI) |
| Чат | ✅ | участники проверяются, rate limit, «лёгкий realtime» (5 с) |
| Edge-cases | ⚠️ | пустые состояния и большие числа проверены; часовые пояса без явного `timeZone` |

## Фаза 5. UX/UI

Отчёт: `docs/UX_AUDIT.md`. Исправлено 11 UX-проблем в рамках этой же ветки (тосты вместо URL, статус-язычок, «Показать ещё», цена в одну строку, модалка награды, упрощённое подтверждение, чат без лишней кнопки и т.д.). Осталось: скелетоны, optimistic-чат, автоскролл, axe-аудит.

## Фаза 6. Метрики и A/B

| Шаг | Статус | Детали |
|---|---|---|
| `track()` | ✅ | `src/lib/analytics.ts`, белый список полей, JSON в stdout, не ломает сценарий |
| События | ✅ | 11 событий (вход, задания, покупки, чат) |
| Feature flags | ⚠️ | дизайн в `docs/AB_TEST_PLAN.md`, код не внедрён (осознанно перед презентацией) |
| Гипотезы | ✅ | 5 гипотез с метриками и минимальной длительностью |

## Фаза 7. Системный дизайн

✅ `docs/ARCHITECTURE.md`: C4 (context/container/component), ER-диаграмма (mermaid), 4 sequence-диаграммы, слои, 5 ADR, риски и техдолг.

## Фаза 8. Чат

| Требование | Статус |
|---|---|
| Транспорт | ⚠️ выбрано «лёгкий realtime»: `router.refresh()` раз в 5 с (`LiveRefresh`) вместо SSE |
| Auth на канал | ✅ только участники (ученик — свой тред, staff — все) |
| History | ✅ из Server Component (без пагинации) |
| Rate limit | ✅ 12 сообщений/мин |
| XSS | ✅ React-экранирование |
| Idempotency/офлайн-очередь/heartbeat | ❌ Deferred (описано в плане) |

## Фаза 9. Исправления

| Приоритет | Что сделано | Коммит |
|---|---|---|
| P0 деньги | атомарные списания/начисления/штрафы через сервис, CHECK-констрейнты, уникальные индексы | `8586545` |
| P0 доступ | разделение CURATOR/ADMIN, гарды на страницах и в экшенах, навигация | `8586545` |
| P0 секреты/лимиты | fail-closed `AUTH_SECRET`, rate limit входа и чата, security-заголовки | `8586545` |
| P0 приватность | подтверждения в private-хранилище + `/api/proofs` с проверкой прав | `8586545` |
| P1 тесты | 11 тестов (unit + integration), `node:test`, скрипты в package.json | `8586545` |
| P2 UX | тосты вместо URL-ошибок, статус-язычок, компактное подтверждение, чистка кабинета | в этой же ветке |
| P2 чат | LiveRefresh 5 с + rate limit | в этой же ветке |

## Фаза 10. Финальные отчёты

| Документ | Статус |
|---|---|
| `AUDIT_REPORT.md` | ✅ executive summary, топ-10, таблица всех находок, что не исправлено, план после |
| `TEST_REPORT.md` | ✅ результаты всех прогонов, покрытие по модулям, скриншоты |
| `docs/ARCHITECTURE.md` | ✅ |
| `docs/UX_AUDIT.md` | ✅ |
| `docs/AB_TEST_PLAN.md` | ✅ |
| `PRESENTATION_CHECKLIST.md` | ✅ демо на 5 минут, что не упадёт, ограничения, аварийные действия |

## Итоговые проверки

- `pnpm typecheck` — ✅ 0 ошибок
- `pnpm test` — ✅ 11/11
- `pnpm build` — ✅ 36 страниц
- smoke (роли, заголовки, приватность подтверждений) — ✅
- откат: тег `v0-pre-audit`
