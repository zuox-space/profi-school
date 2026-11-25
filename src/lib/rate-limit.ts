/**
 * Простой rate limiter в памяти процесса (sliding window по ключу).
 * Подходит для одного инстанса Next.js (демо/школа). Для нескольких инстансов
 * меняется на Redis/Upstash — интерфейс функции останется тем же.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export type RateLimitResult = { ok: boolean; retryAfterSec: number; remaining: number };

export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSec: 0, remaining: limit - 1 };
  }

  if (bucket.count >= limit) {
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)), remaining: 0 };
  }

  bucket.count += 1;
  return { ok: true, retryAfterSec: 0, remaining: limit - bucket.count };
}

/** Сброс счётчика (например, после успешного входа). */
export function resetRateLimit(key: string) {
  buckets.delete(key);
}

/** Ключ клиента из заголовков прокси (или заглушка для локальной разработки). */
export function clientKey(headers: Headers, scope: string): string {
  const ip =
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    "local";
  return `${scope}:${ip}`;
}

/** Периодическая очистка, чтобы Map не рос бесконечно. */
if (typeof setInterval === "function") {
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(key);
  }, 60_000);
  // не держим процесс живым из-за таймера
  if (typeof timer === "object" && "unref" in timer) timer.unref();
}
