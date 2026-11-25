import io, re
p = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\AUDIT_PROGRESS.md"
s = io.open(p, encoding="utf-8").read()

updated = s[: s.index("## Фаза 2–10")]
updated += '''## Фаза 2. Тестовый харнесс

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
'''
io.open(p, "w", encoding="utf-8", newline="\n").write(updated)
print("AUDIT_PROGRESS updated")