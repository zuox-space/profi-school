// Полная проверка PWA: манифест, service worker, кэш и настоящий офлайн
// (тест поднимает production-сервер и выключает его, чтобы проверить офлайн-режим).
import puppeteer from "puppeteer-core";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const NEXT_BIN = require.resolve("next/dist/bin/next");
const PORT = Number(process.env.PWA_PORT || 3210);
const BASE = process.env.BASE_URL || `http://127.0.0.1:${PORT}`;
const OWN_SERVER = !process.env.BASE_URL;
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";

let failed = 0;
const check = (ok, msg) => {
  console.log(ok ? `  ✓ ${msg}` : `  ✗ ${msg}`);
  if (!ok) failed++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let server = null;
if (OWN_SERVER) {
  server = spawn(process.execPath, [NEXT_BIN, "start", "-p", String(PORT)], {
    stdio: "ignore",
    env: { ...process.env, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1" },
  });
  const started = Date.now();
  let up = false;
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
}

try {
  const manifestRes = await fetch(`${BASE}/manifest.webmanifest`);
  const manifestText = await manifestRes.text();
  let manifest = {};
  try {
    manifest = JSON.parse(manifestText);
  } catch {}
  check(manifestRes.ok, `манифест отдаётся (${manifestRes.status})`);
  check((manifestRes.headers.get("content-type") || "").includes("manifest"), "content-type манифеста корректен");
  check(manifest.name?.includes("Школьные дела"), "имя приложения");
  check(manifest.display === "standalone", "display: standalone");
  check(manifest.theme_color === "#003D58", "theme_color #003D58");
  check((manifest.icons?.length || 0) >= 3, `иконок: ${manifest.icons?.length}`);
  check(manifest.icons.some((i) => i.purpose === "maskable"), "есть maskable-иконка");
  check((manifest.shortcuts?.length || 0) >= 3, `шорткатов: ${manifest.shortcuts?.length}`);

  const iconRes = await fetch(`${BASE}${manifest.icons[0].src}`);
  check(iconRes.ok && (iconRes.headers.get("content-type") || "").includes("image"), "иконка 192 доступна");

  const swRes = await fetch(`${BASE}/sw.js`);
  const swText = await swRes.text();
  check(swRes.ok, "sw.js отдаётся");
  check((swRes.headers.get("cache-control") || "").includes("no-cache"), "sw.js не кэшируется браузером");
  check(swText.includes("kp-static-") && swText.includes("VERSION"), "sw.js содержит версию кэша");

  const browser = await puppeteer.launch({ executablePath: EDGE, headless: "new", args: ["--no-sandbox"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true });

  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    const text = m.text();
    const expectedOfflineNoise = /ERR_FAILED|ERR_CONNECTION_REFUSED|Failed to fetch RSC payload|Failed to load resource/;
    if (m.type() === "error" && !expectedOfflineNoise.test(text)) errors.push(text);
  });

  await page.goto(BASE, { waitUntil: "networkidle2" });
  const registered = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return { ok: false, reason: "нет serviceWorker" };
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((r) => setTimeout(() => r(null), 15000)),
    ]);
    return reg ? { ok: true, state: reg.active?.state } : { ok: false, reason: "не активировался" };
  });
  check(registered.ok, `service worker активен (${registered.state || registered.reason})`);

  const controlled = await page
    .waitForFunction(() => Boolean(navigator.serviceWorker.controller), { timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  check(controlled, "service worker управляет страницей");

  const cachesInfo = await page.evaluate(async () => {
    const names = await caches.keys();
    const stat = await caches.open("kp-static-v2");
    const keys = await stat.keys();
    return { names, precached: keys.map((r) => new URL(r.url).pathname) };
  });
  check(cachesInfo.names.includes("kp-static-v2"), `кэши: ${cachesInfo.names.join(", ")}`);
  check(cachesInfo.precached.includes("/offline"), "офлайн-страница в кэше");

  // открываем страницу, чтобы она попала в кэш
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle2" });
  await sleep(600);

  // настоящий офлайн: гасим сервер
  if (server) {
    server.kill();
    await sleep(2500);
  }

  let offlineOk = false;
  try {
    await page.goto(`${BASE}/tasks`, { waitUntil: "domcontentloaded", timeout: 20000 });
    offlineOk = (await page.content()).includes("Нет подключения к сети");
  } catch {
    offlineOk = (await page.content()).includes("Нет подключения к сети");
  }
  check(offlineOk, "офлайн: показана страница-заглушка");
  await page.screenshot({ path: "shots/pwa-offline.png" });

  const cachedPage = await page
    .goto(`${BASE}/login`, { waitUntil: "domcontentloaded", timeout: 20000 })
    .then(async () => (await page.content()).includes("Вход в систему"))
    .catch(() => false);
  check(cachedPage, "офлайн: ранее открытая страница берётся из кэша");

  check(errors.length === 0, `ошибок в консоли: ${errors.length}${errors.length ? " → " + errors[0] : ""}`);

  await browser.close();
} finally {
  if (server) server.kill();
}

console.log(failed === 0 ? "\nPWA: ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ" : `\nPWA: ПРОВАЛЕНО ${failed}`);
process.exit(failed === 0 ? 0 : 1);
