import assert from "node:assert/strict";
import test from "node:test";
import { rateLimit, resetRateLimit } from "../../src/lib/rate-limit";

test("rateLimit пропускает в пределах лимита и блокирует сверх него", () => {
  const key = `test:${Math.random()}`;
  for (let i = 0; i < 3; i += 1) {
    assert.equal(rateLimit(key, 3, 60_000).ok, true, `попытка ${i + 1} должна проходить`);
  }
  const blocked = rateLimit(key, 3, 60_000);
  assert.equal(blocked.ok, false);
  assert.ok(blocked.retryAfterSec > 0, "должно вернуться время ожидания");
});

test("resetRateLimit сбрасывает счётчик после успешного входа", () => {
  const key = `test:${Math.random()}`;
  rateLimit(key, 1, 60_000);
  assert.equal(rateLimit(key, 1, 60_000).ok, false);
  resetRateLimit(key);
  assert.equal(rateLimit(key, 1, 60_000).ok, true);
});

test("ключи разных клиентов не мешают друг другу", () => {
  const a = `test:a:${Math.random()}`;
  const b = `test:b:${Math.random()}`;
  rateLimit(a, 1, 60_000);
  assert.equal(rateLimit(a, 1, 60_000).ok, false);
  assert.equal(rateLimit(b, 1, 60_000).ok, true);
});
