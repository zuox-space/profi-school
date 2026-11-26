import io
base = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints"

# tests/README — добавить E2E и a11y
p = base + r"\tests\README.md"
s = io.open(p, encoding="utf-8").read()
s = s.replace("""E2E/скриншоты (требуют запущенного `pnpm dev` и полного сида):

```bash
pnpm seed              # демо-данные
pnpm check:responsive  # 96 проверок вёрстки на 6 размерах экрана
pnpm test:e2e          # сценарий ученика: задание → фото → проверка → начисление
```""", """UI/E2E (требуют запущенного `pnpm dev` и сида `pnpm seed`):

```bash
pnpm seed              # демо-данные
pnpm test:flows        # 6 сквозных сценариев: ученик, куратор, магазин, кросс-роль, 404
pnpm test:a11y         # 7 экранов через axe-core (WCAG 2.0 A/AA), критичных нарушений нет
pnpm test:ui           # flows + a11y
pnpm check:responsive  # 96 проверок вёрстки на 6 размерах экрана
pnpm test:all          # typecheck + unit/integration + UI
```

E2E работают на Edge через `puppeteer-core` (отдельная сессия на каждую роль), создают свои
данные (`e2e-*`) и убирают их в `after()`.""")
s = s.replace("""  integration/
    money.test.ts         # списание/начисление/штраф на реальной БД
```""", """  integration/
    money.test.ts         # списание/начисление/штраф на реальной БД
  e2e/
    helpers.mjs           # запуск браузера, изолированные сессии, тосты
    flows.test.mjs        # 6 сквозных сценариев (роли, деньги, магазин, 404)
    a11y.test.mjs         # axe-core на 7 экранах
```""")
s = s.replace("""## Что пока не покрыто

- E2E на Playwright не подключён: используется существующий харнесс на `puppeteer-core` (`scripts/e2e.mjs`, `scripts/responsive.mjs`) — он проверяет UI, но не входит в `pnpm test`;
- API-роуты (`/api/auth/*`, `/api/stats`, `/api/proofs`) покрыты только ручным smoke-тестом (`scripts/_smoke.mjs`), автотестов нет;
- нет измерения покрытия (c8/istanbul) — оценивается вручную по `TEST_REPORT.md`.""", """## Что пока не покрыто

- API-роуты (`/api/auth/*`, `/api/stats`) — только smoke-статусы; `/api/proofs` покрыт E2E (401 без сессии);
- нет измерения покрытия (c8/istanbul) — оценивается вручную по `TEST_REPORT.md`;
- тесты не запускаются в CI (workflow не добавлен).""")
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("tests/README updated")

# TEST_REPORT — добавить E2E и a11y результаты
p = base + r"\TEST_REPORT.md"
s = io.open(p, encoding="utf-8").read()
s = s.replace("""| Smoke ролей и заголовков | `scripts/_smoke.mjs` | ✅ пройден (см. таблицу ниже) |""",
"""| Smoke ролей и заголовков | `scripts/_smoke.mjs` | ✅ пройден (см. таблицу ниже) |
| E2E сценарии (6) | `pnpm test:flows` | ✅ 6 / 6 |
| Доступность (axe, 7 экранов) | `pnpm test:a11y` | ✅ 0 critical, 0 serious |
| Вёрстка 6 экранов | `pnpm check:responsive` | ✅ 96 проверок, 0 страниц со скроллом |""")
s = s.replace("""## Скриншоты (папка `shots/`)""", """## E2E-сценарии (`tests/e2e/flows.test.mjs`, 6 тестов)

| Сценарий | Что проверяет |
|---|---|
| ученик: кабинет → задания → карточка | 200, блок баланса, карточка с описанием, 0 ошибок в консоли |
| куратор: зачёт задания | клик «Засчитать» → тост, баланс +100, статус `COMPLETED`, ровно 1 `ACCRUAL` |
| магазин: обмен | клик «Обменять» → подтверждение → баланс −100, код `КП-XXXXX`, остаток −1 |
| магазин: нехватка КП | формы обмена нет, показано «не хватает 450», баланс не изменился |
| кросс-роль | ученик и куратор → `/dashboard`, куратор видит `/admin/redemptions`, админ — `/admin/users` и `/admin/levels` |
| ошибки | `/api/proofs/...` → 401, страница 404 не пустая |

## Доступность (`tests/e2e/a11y.test.mjs`, axe-core, 7 экранов)

Проверены: кабинет ученика, список заданий, маркетплейс, профиль, кабинет куратора, пользователи (админ), вход. Теги `wcag2a`, `wcag2aa`.

Найдено и исправлено:

| Нарушение | Где было | Исправление |
|---|---|---|
| `select-name` (critical) | сортировка в маркетплейсе, выбор роли в `/admin/users`, `/admin/requests`, `/admin/staff` | добавлены `aria-label` |
| `color-contrast` (serious) | приглушённый текст `brand-400` на подложке `brand-50` (список заданий, профиль) | `brand-400` затемнён: `#3F7B99 → #356E8A` (контраст 4.7:1) |
| `aria-prohibited-attr` (serious) | `span` с `aria-label` внутри компонента `Coin` | `role="img" aria-label="курпоинт"` |

После правок: **0 critical, 0 serious** на всех 7 экранах.

## Скриншоты (папка `shots/`)""")
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("TEST_REPORT updated")

# AUDIT_REPORT — обновить статусы C10/M3-ish и добавить E2E/a11y в список сделанного
p = base + r"\AUDIT_REPORT.md"
s = io.open(p, encoding="utf-8").read()
s = s.replace("| C10 | High | Тесты | — | нет автотестов | **Fixed** (частично: unit+integration, без E2E в CI) |",
              "| C10 | High | Тесты | — | нет автотестов | **Fixed**: 11 unit/integration + 6 E2E + 7 a11y-экранов |")
s = s.replace("| M9 | Medium | UX чата | — | нет индикатора «отправляется», автоскролла | Deferred |",
              "| M9 | Medium | UX чата | — | нет индикатора «отправляется», автоскролла | Deferred |\n| M10 | Medium | A11y | `select`, `Coin`, палитра | нет имён у селектов, контраст 3.9:1, `aria-label` на `span` | **Fixed** (axe: 0 critical/serious) |")
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("AUDIT_REPORT updated")