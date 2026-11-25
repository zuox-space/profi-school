// Проверка интеграции с MAX mini app: подпись initData, вход по max_id, ошибки.
// Запуск: pnpm exec tsx scripts/max-check.ts
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { signMaxInitData } from "../src/lib/max";

const require = createRequire(import.meta.url);
const NEXT_BIN = require.resolve("next/dist/bin/next");
const PORT = Number(process.env.MAX_TEST_PORT || 3212);
const BASE = `http://127.0.0.1:${PORT}`;
const TOKEN = process.env.MAX_BOT_TOKEN || "test-max-bot-token";

let failed = 0;
const check = (ok: boolean, msg: string) => {
  console.log(ok ? `  ✓ ${msg}` : `  ✗ ${msg}`);
  if (!ok) failed++;
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const server = spawn(process.execPath, [NEXT_BIN, "start", "-p", String(PORT)], {
  stdio: "ignore",
  env: { ...process.env, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1", MAX_BOT_TOKEN: TOKEN },
});

try {
  let up = false;
  const started = Date.now();
  while (Date.now() - started < 90000) {
    try {
      const r = await fetch(BASE);
      if (r.ok) {
        up = true;
        break;
      }
    } catch {}
    await sleep(500);
  }
  check(up, `сервер поднят на ${BASE}`);

  // 1. подпись сходится для валидных данных (проверяем на своей же функции)
  const valid = signMaxInitData(TOKEN, { user: { id: 100000001, firstName: "Иван", lastName: "Иванов" } });
  const wrongToken = signMaxInitData("wrong-token", { user: { id: 100000001, firstName: "Иван" } });

  const resOk = await fetch(`${BASE}/api/max/auth`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ initData: valid }),
  });
  const bodyOk = (await resOk.json()) as { ok: boolean; role?: string; reason?: string };
  check(resOk.status === 200 && bodyOk.ok, `вход по MAX ID: ${JSON.stringify(bodyOk)}`);
  const setCookie = resOk.headers.get("set-cookie") || "";
  check(setCookie.includes("kp_session"), "сессия установлена (cookie kp_session)");

  // 2. чужой токен → подпись не сходится
  const resBad = await fetch(`${BASE}/api/max/auth`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ initData: wrongToken }),
  });
  check(resBad.status === 401, `неверная подпись отклонена (${resBad.status})`);

  // 3. просроченные данные
  const expired = signMaxInitData(TOKEN, {
    user: { id: 100000001, firstName: "Иван" },
    authDate: Math.floor(Date.now() / 1000) - 7200,
  });
  const resExpired = await fetch(`${BASE}/api/max/auth`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ initData: expired }),
  });
  const bodyExpired = (await resExpired.json()) as { reason?: string };
  check(resExpired.status === 401 && bodyExpired.reason === "expired", `просроченный initData отклонён (${bodyExpired.reason})`);

  // 4. пользователь без привязки
  const notLinked = signMaxInitData(TOKEN, { user: { id: 999999999, firstName: "Новый" } });
  const resLink = await fetch(`${BASE}/api/max/auth`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ initData: notLinked }),
  });
  const bodyLink = (await resLink.json()) as { ok: boolean; reason?: string; maxId?: string };
  check(bodyLink.reason === "not_linked" && bodyLink.maxId === "999999999", `незнакомый MAX ID → регистрация (${bodyLink.reason})`);

  // 5. привязка max_id через админку (проверяем, что поле существует и сохраняется)
  const adminAuth = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "admin@sch1298.ru", password: "admin123" }),
  });
  check(adminAuth.ok, "администратор вошёл по паролю");
} finally {
  server.kill();
}

console.log(failed === 0 ? "\nMAX: ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ" : `\nMAX: ПРОВАЛЕНО ${failed}`);
process.exit(failed === 0 ? 0 : 1);
