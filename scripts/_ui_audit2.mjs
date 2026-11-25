import puppeteer from "puppeteer-core";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const base = "http://127.0.0.1:3000";
const b = await puppeteer.launch({ executablePath: EDGE, headless: "new", args: ["--no-sandbox"] });
const report = { consoleErrors: {}, shots: [] };

async function session(email, password, role) {
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push("page:" + String(e).slice(0, 100)));
  p.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("favicon")) errors.push("console:" + m.text().slice(0, 100));
  });
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.goto(base + "/login", { waitUntil: "networkidle2" });
  await p.type('input[name="email"]', email);
  await p.type('input[name="password"]', password);
  await p.click('button[type="submit"]');
  await new Promise((r) => setTimeout(r, 2600));
  report.consoleErrors[role] = [];
  return { ctx, p, errors, role };
}

async function visit(s, path, file) {
  await s.p.goto(base + path, { waitUntil: "networkidle2" });
  await new Promise((r) => setTimeout(r, 500));
  report.consoleErrors[s.role].push(...s.errors.splice(0));
  if (file) {
    await s.p.screenshot({ path: `shots/audit2_${file}.png`, fullPage: true });
    report.shots.push(file);
  }
}

const s = await session("student@sch1298.ru", "student123", "student");
for (const [path, file] of [["/dashboard", "student_dashboard"], ["/tasks", "student_tasks"], ["/marketplace", "student_market"], ["/support", "student_support"]]) await visit(s, path, file);
await s.p.goto(base + "/tasks", { waitUntil: "networkidle2" });
const href = await s.p.evaluate(() => [...document.querySelectorAll("a[href^='/tasks/']")].find((a) => /субботник/i.test(a.innerText))?.getAttribute("href"));
if (href) await visit(s, href, "student_task");
await s.ctx.close();

const c = await session("curator@sch1298.ru", "curator123", "curator");
for (const [path, file] of [["/dashboard", "curator_dashboard"], ["/tasks", "curator_tasks"], ["/marketplace", "curator_market"], ["/admin/redemptions", "curator_redemptions"]]) await visit(c, path, file);
report.curatorNav = await c.p.evaluate(() => ({
  hasAdminSection: document.body.innerText.includes("Администрирование"),
  hasUsersLink: Boolean(document.querySelector('a[href="/admin/users"]')),
  hasIssueLink: Boolean(document.querySelector('a[href="/admin/redemptions"]')),
}));
await c.ctx.close();

const a = await session("admin@sch1298.ru", "admin", "admin");
for (const [path, file] of [["/admin/users", "admin_users"], ["/admin/levels", "admin_levels"], ["/dashboard", "admin_dashboard"]]) await visit(a, path, file);
report.adminNav = await a.p.evaluate(() => ({
  hasUsersLink: Boolean(document.querySelector('a[href="/admin/users"]')),
  hasLevelsLink: Boolean(document.querySelector('a[href="/admin/levels"]')),
}));
await a.ctx.close();

console.log(JSON.stringify(report, null, 1));
await b.close();