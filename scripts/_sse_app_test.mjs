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
  return { ctx, p };
}

const student = await prisma.user.findUniqueOrThrow({ where: { email: "student@sch1298.ru" } });
const task = await prisma.task.findFirstOrThrow({ where: { status: "OPEN" } });
await prisma.taskApplication.deleteMany({ where: { taskId: task.id, studentId: student.id } });
const app = await prisma.taskApplication.create({ data: { taskId: task.id, studentId: student.id, status: "PENDING" } });

const s = await login("student@sch1298.ru", "student123");
await s.p.goto(base + `/tasks/${task.id}`, { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 1200));
const before = await s.p.evaluate(() => document.body.innerText.match(/На проверке|На рассмотрении|Отправлен на проверку|Ждёт проверки/)?.[0] || "нет-статуса");
const statusBefore = await prisma.taskApplication.findUniqueOrThrow({ where: { id: app.id } });

const a = await login("admin@sch1298.ru", "admin");
const t0 = Date.now();
await a.p.goto(base + `/applications/${app.id}`, { waitUntil: "networkidle2" });
await Promise.all([
  a.p.waitForNavigation({ waitUntil: "networkidle2", timeout: 20000 }).catch(() => null),
  a.p.evaluate(() => [...document.querySelectorAll("button")].find((x) => /Согласовать|Назначить|Одобрить/.test(x.innerText))?.click()),
]);

let seenAt = null, afterText = null;
for (let i = 0; i < 120; i += 1) {
  const txt = await s.p.evaluate(() => document.body.innerText);
  if (/Назначено|Согласовано|вы назначены|Уже назначено/.test(txt)) { seenAt = Date.now() - t0; afterText = txt.match(/Назначено|Согласовано|вы назначены|Уже назначено/)?.[0]; break; }
  await new Promise((r) => setTimeout(r, 50));
}
console.log(JSON.stringify({ before, statusBefore: statusBefore.status, seenAtMs: seenAt, afterText, ok: seenAt !== null && seenAt < 2000 }));

await prisma.taskApplication.deleteMany({ where: { id: app.id } });
await a.ctx.close();
await s.ctx.close();
await prisma.$disconnect();
await b.close();