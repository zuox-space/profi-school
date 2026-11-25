/**
 * Аналитика продукта: единая точка для событий (login_success, task_rewarded, purchase_completed…).
 * Сейчас события пишутся структурированным JSON в stdout (без персональных данных),
 * чтобы их можно было собирать любым лог-коллектором. Замена на БД/PostHog —
 * внутри этой функции, вызывающий код не меняется.
 */

export type AnalyticsEvent =
  | "login_success"
  | "login_fail"
  | "task_created"
  | "task_submitted"
  | "task_rewarded"
  | "task_no_show"
  | "purchase_completed"
  | "purchase_failed"
  | "chat_message_sent"
  | "chat_rate_limited"
  | "page_view";

export type AnalyticsProps = Record<string, string | number | boolean | null | undefined>;

/** Разрешённые поля: идентификаторы и суммы, никаких имён, почт и текстов сообщений. */
const ALLOWED_KEYS = new Set([
  "userId",
  "role",
  "taskId",
  "applicationId",
  "awardId",
  "redemptionId",
  "points",
  "amount",
  "balanceAfter",
  "reason",
  "route",
  "screen",
  "source",
]);

export function track(event: AnalyticsEvent, props: AnalyticsProps = {}) {
  const safe: AnalyticsProps = {};
  for (const [key, value] of Object.entries(props)) {
    if (ALLOWED_KEYS.has(key)) safe[key] = value;
  }

  const payload = { ts: new Date().toISOString(), event, ...safe };

  try {
    // В продакшене здесь будет отправка в коллектор (PostHog/ClickHouse/…).
    if (process.env.NODE_ENV !== "test") {
      console.info(`[analytics] ${JSON.stringify(payload)}`);
    }
  } catch {
    // аналитика никогда не должна ломать основной сценарий
  }
}
