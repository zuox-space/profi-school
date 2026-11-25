import puppeteer from "puppeteer-core";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const b = await puppeteer.launch({ executablePath: EDGE, headless: "new", args: ["--no-sandbox"] });
const base = "http://127.0.0.1:3000";
const out = {};

async function session(email, password) {
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e).slice(0, 100)));
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await p.goto(base + "/login", { waitUntil: "networkidle2" });
  await p.type('input[name="email"]', email);
  await p.type('input[name="password"]', password);
  await p.click('button[type="submit"]');
  await new Promise((r) => setTimeout(r, 2500));
  return { ctx, p, errors };
}

const s = await session("student@sch1298.ru", "student123");
out.studentErrors = s.errors;
out.student = {};
for (const path of ["/dashboard", "/tasks", "/marketplace", "/history", "/my-awards", "/notifications", "/support", "/profile", "/tasks/new", "/admin/users"]) {
  const res = await s.p.goto(base + path, { waitUntil: "networkidle2" });
  out.student[path] = { status: res.status(), url: s.p.url().replace(base, "") };
}
await s.ctx.close();

const c = await session("curator@sch1298.ru", "curator123");
out.curatorErrors = c.errors;
out.curator = {};
for (const path of ["/tasks/new", "/admin/redemptions", "/admin/users", "/admin/staff", "/reports"]) {
  const res = await c.p.goto(base + path, { waitUntil: "networkidle2" });
  out.curator[path] = { status: res.status(), url: c.p.url().replace(base, "") };
}
await c.ctx.close();

const a = await session("admin@sch1298.ru", "admin");
out.adminErrors = a.errors;
out.admin = {};
for (const path of ["/admin/users", "/admin/staff", "/admin/categories", "/admin/levels", "/admin/redemptions", "/reports"]) {
  const res = await a.p.goto(base + path, { waitUntil: "networkidle2" });
  out.admin[path] = res.status();
}
const hdr = await a.p.goto(base + "/dashboard", { waitUntil: "networkidle2" });
const headers = hdr.headers();
out.headers = {
  csp: Boolean(headers["content-security-policy"]),
  xfo: headers["x-frame-options"],
  nosniff: headers["x-content-type-options"],
  hsts: Boolean(headers["strict-transport-security"]),
};
await a.ctx.close();

const anonCtx = await b.createBrowserContext();
const anon = await anonCtx.newPage();
const proof = await anon.goto(base + "/api/proofs/test.png", { waitUntil: "networkidle2" });
out.proofAnon = proof.status();
await anonCtx.close();

console.log(JSON.stringify(out, null, 1));
await b.close();