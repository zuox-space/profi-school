import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const base = "http://127.0.0.1:3000";
const b = await puppeteer.launch({ executablePath: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", headless: "new", args: ["--no-sandbox"] });

async function login(email, password) {
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: 1280, height: 900 });
  await p.goto(base + "/login", { waitUntil: "networkidle2" });
  await p.type('input[name="email"]', email);
  await p.type('input[name="password"]', password);
  await Promise.all([p.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => null), p.click('button[type="submit"]')]);
  await new Promise((r) => setTimeout(r, 1200));
  return { ctx, p };
}

// ---------- 1. счётчик заявок у админа ----------
const email = `sse-pending-${Date.now()}@sch1298.ru`;
const pending = await prisma.user.create({
  data: { email, passwordHash: "x", fullName: "Кандидат Эсэсов", role: "STUDENT", status: "PENDING", className: "9А" },
});

const adminA = await login("admin@sch1298.ru", "admin");
await adminA.p.goto(base + "/dashboard", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 1200));
const badgeBefore = await adminA.p.evaluate(() => {
  const link = [...document.querySelectorAll('aside a')].find((a) => a.getAttribute("href") === "/admin/requests");
  return link?.innerText.trim() ?? null;
});

const adminB = await login("admin@sch1298.ru", "admin");
const t0 = Date.now();
await adminB.p.goto(base + "/admin/requests", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 1200));
await Promise.all([
  adminB.p.waitForNavigation({ waitUntil: "networkidle2", timeout: 20000 }).catch(() => null),
  adminB.p.evaluate(() => [...document.querySelectorAll("button")].find((x) => /Подтвердить|Одобрить|Принять/.test(x.innerText))?.click()),
]);

let badgeAfter = null, badgeSeenAt = null;
for (let i = 0; i < 100; i += 1) {
  const txt = await adminA.p.evaluate(() => {
    const link = [...document.querySelectorAll('aside a')].find((a) => a.getAttribute("href") === "/admin/requests");
    return link?.innerText.trim() ?? null;
  });
  if (txt && txt !== badgeBefore) { badgeAfter = txt; badgeSeenAt = Date.now() - t0; break; }
  await new Promise((r) => setTimeout(r, 50));
}
console.log("счётчик заявок:", JSON.stringify({ badgeBefore, badgeAfter, badgeSeenAt }));

// ---------- 2. чат поддержки ----------
const student = await prisma.user.findUniqueOrThrow({ where: { email: "student@sch1298.ru" } });
const s = await login("student@sch1298.ru", "student123");
await s.p.goto(base + "/support", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 1500));
const beforeText = await s.p.evaluate(() => document.body.innerText.length);
const mark = `SSE-проверка ${Date.now()}`;

const t1 = Date.now();
await adminA.p.goto(base + "/support", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 1200));
const threadLink = await adminA.p.evaluate(() => document.querySelector('a[href^="/support?thread="]')?.getAttribute("href"));
if (threadLink) await adminA.p.goto(base + threadLink, { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 800));
await adminA.p.evaluate((text) => {
  const area = document.querySelector('textarea[name="text"], input[name="text"]');
  if (!area) return;
  const setter = Object.getOwnPropertyDescriptor(area instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype, "value").set;
  setter.call(area, text);
  area.dispatchEvent(new Event("input", { bubbles: true }));
}, mark);
await adminA.p.evaluate(() => document.querySelector('form button[type="submit"], form button:not([type="button"])')?.click());

let chatSeenAt = null;
for (let i = 0; i < 140; i += 1) {
  const has = await s.p.evaluate((text) => document.body.innerText.includes(text), mark);
  if (has) { chatSeenAt = Date.now() - t1; break; }
  await new Promise((r) => setTimeout(r, 50));
}
console.log("чат поддержки:", JSON.stringify({ beforeLen: beforeText, chatSeenAt, ok: chatSeenAt !== null && chatSeenAt < 3000 }));

await prisma.user.deleteMany({ where: { email } });
await prisma.supportMessage.deleteMany({ where: { text: { contains: mark } } });
await adminA.ctx.close();
await adminB.ctx.close();
await s.ctx.close();
await prisma.$disconnect();
await b.close();