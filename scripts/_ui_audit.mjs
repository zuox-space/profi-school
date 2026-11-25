import puppeteer from "puppeteer-core";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const base = "http://127.0.0.1:3000";
const b = await puppeteer.launch({ executablePath: EDGE, headless: "new", args: ["--no-sandbox"] });
const report = { consoleErrors: {}, overflow: {}, shots: [] };

async function session(email, password, role) {
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e).slice(0, 120)));
  p.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 120)); });
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.goto(base + "/login", { waitUntil: "networkidle2" });
  await p.type('input[name="email"]', email);
  await p.type('input[name="password"]', password);
  await p.click('button[type="submit"]');
  await new Promise((r) => setTimeout(r, 2600));
  report.consoleErrors[role] = errors;
  return { ctx, p, errors };
}

async function shot(p, path, file) {
  await p.goto(base + path, { waitUntil: "networkidle2" });
  await new Promise((r) => setTimeout(r, 700));
  const w = await p.evaluate(() => document.documentElement.scrollWidth);
  if (w > 391) report.overflow[path] = w;
  await p.screenshot({ path: `shots/audit_${file}.png`, fullPage: true });
  report.shots.push(file);
}

const s = await session("student@sch1298.ru", "student123", "student");
for (const [path, file] of [["/dashboard", "student_dashboard"], ["/tasks", "student_tasks"], ["/marketplace", "student_market"], ["/support", "student_support"], ["/history", "student_history"]]) {
  await shot(s.p, path, file);
}
// карточка задания
await s.p.goto(base + "/tasks", { waitUntil: "networkidle2" });
const href = await s.p.evaluate(() => [...document.querySelectorAll("a[href^='/tasks/']")].find((a) => /субботник/i.test(a.innerText))?.getAttribute("href"));
if (href) await shot(s.p, href, "student_task");
await s.ctx.close();

const c = await session("curator@sch1298.ru", "curator123", "curator");
for (const [path, file] of [["/dashboard", "curator_dashboard"], ["/tasks", "curator_tasks"], ["/marketplace", "curator_market"], ["/admin/redemptions", "curator_redemptions"], ["/reports", "curator_reports"]]) {
  await shot(c.p, path, file);
}
// есть ли у куратора кнопка создания награды
await c.p.goto(base + "/marketplace", { waitUntil: "networkidle2" });
report.curatorCanCreateAward = await c.p.evaluate(() => document.body.innerText.includes("Новая награда") || document.body.innerText.includes("Добавить награду"));
await c.ctx.close();

const a = await session("admin@sch1298.ru", "admin", "admin");
for (const [path, file] of [["/admin/users", "admin_users"], ["/admin/levels", "admin_levels"], ["/admin/redemptions", "admin_redemptions"], ["/dashboard", "admin_dashboard"]]) {
  await shot(a.p, path, file);
}
await a.ctx.close();

// 404 и логин на мобильном
const anon = await b.createBrowserContext();
const v = await anon.newPage();
await v.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const r404 = await v.goto(base + "/no-such-page", { waitUntil: "networkidle2" });
report.notFoundStatus = r404.status();
await v.screenshot({ path: "shots/audit_404.png" });
await v.goto(base + "/login", { waitUntil: "networkidle2" });
await v.screenshot({ path: "shots/audit_login.png" });
await anon.close();

console.log(JSON.stringify(report, null, 1));
await b.close();