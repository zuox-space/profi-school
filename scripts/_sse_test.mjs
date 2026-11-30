import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const base = "http://127.0.0.1:3000";
const student = await prisma.user.findUniqueOrThrow({ where: { email: "student@sch1298.ru" } });

async function login(role) {
  const accounts = { admin: ["admin@sch1298.ru", "admin"], student: ["student@sch1298.ru", "student123"] }[role];
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: 1280, height: 900 });
  await p.goto(base + "/login", { waitUntil: "networkidle2" });
  await p.type('input[name="email"]', accounts[0]);
  await p.type('input[name="password"]', accounts[1]);
  await Promise.all([p.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => null), p.click('button[type="submit"]')]);
  return { ctx, p };
}

const b = await puppeteer.launch({ executablePath: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", headless: "new", args: ["--no-sandbox"] });

const s = await login("student");
await s.p.goto(base + "/dashboard", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 1500));

const balanceBefore = await s.p.evaluate(() => document.querySelector("aside")?.innerText.match(/(\d[\d\s]*)\s*КП/)?.[1]);
console.log("баланс до:", balanceBefore);

// админ корректирует баланс напрямую в БД — событие должно уйти через publishBalance
// (эмулируем реальный экшен: меняем баланс и публикуем через серверный код нельзя снаружи,
// поэтому проверяем именно SSE-доставку при изменении через UI-админа ниже)

// 1) SSE-подключение живо и отдаёт hello?
const stream = await s.p.evaluate(async () => {
  const res = await fetch("/api/events");
  const reader = res.body.getReader();
  const { value } = await reader.read();
  const chunk = new TextDecoder().decode(value);
  reader.cancel();
  return { status: res.status, contentType: res.headers.get("content-type"), chunk: chunk.slice(0, 120) };
});
console.log("SSE:", JSON.stringify(stream));

await s.ctx.close();

// 2) админ меняет баланс через свой UI, ученик видит мгновенно
const a = await login("admin");
const s2 = await login("student");
await s2.p.goto(base + "/dashboard", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 1500));
const before = await s2.p.evaluate(() => document.querySelector("aside")?.innerText.match(/(\d[\d\s]*)\s*КП/)?.[1]?.replace(/\s/g, ""));

await a.p.goto(base + `/admin/users/${student.id}`, { waitUntil: "networkidle2" });
await a.p.evaluate(() => {
  const input = document.querySelector('input[name="amount"]');
  if (input) {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    setter.call(input, "5");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }
});
const t0 = Date.now();
await Promise.all([
  a.p.waitForNavigation({ waitUntil: "networkidle2", timeout: 20000 }).catch(() => null),
  a.p.evaluate(() => [...document.querySelectorAll("button")].find((x) => /Начислить|Скорректировать|Применить/.test(x.innerText))?.click()),
]);

let seenAt = null;
for (let i = 0; i < 100; i += 1) {
  const now = await s2.p.evaluate(() => document.querySelector("aside")?.innerText.match(/(\d[\d\s]*)\s*КП/)?.[1]?.replace(/\s/g, ""));
  if (now && now !== before) { seenAt = Date.now() - t0; break; }
  await new Promise((r) => setTimeout(r, 50));
}
console.log(JSON.stringify({ before, seenAtMs: seenAt, ok: seenAt !== null && seenAt < 1500 }));

await prisma.user.update({ where: { id: student.id }, data: { balance: student.balance } });
await a.ctx.close();
await s2.ctx.close();
await prisma.$disconnect();
await b.close();