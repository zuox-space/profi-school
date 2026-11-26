import puppeteer from "puppeteer-core";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const base = "http://127.0.0.1:3000";
const b = await puppeteer.launch({ executablePath: EDGE, headless: "new", args: ["--no-sandbox"] });
async function as(email, pass, mobile) {
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport(mobile ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1440, height: 900 });
  await p.goto(base + "/login", { waitUntil: "networkidle2" });
  await p.type('input[name="email"]', email);
  await p.type('input[name="password"]', pass);
  await p.click('button[type="submit"]');
  await new Promise((r) => setTimeout(r, 2500));
  return { ctx, p };
}

const c = await as("curator@sch1298.ru", "curator123", false);
await c.p.goto(base + "/dashboard", { waitUntil: "networkidle2" });
const staff = await c.p.evaluate(() =>
  [...document.querySelectorAll("a")].filter((a) => a.href.includes("/tasks") || a.href.includes("/applications"))
    .map((a) => ({ label: a.innerText.split("\n")[0], to: a.getAttribute("href") }))
);
console.log("curator:", JSON.stringify(staff));
// кликаем «Откликов ждут»
await c.p.evaluate(() => [...document.querySelectorAll("a")].find((a) => /Откликов ждут/.test(a.innerText))?.click());
await new Promise((r) => setTimeout(r, 2000));
console.log("click ->", c.p.url().replace(base, ""));
await c.p.screenshot({ path: "shots/links_curator.png", clip: { x: 260, y: 60, width: 900, height: 260 } });
await c.ctx.close();

const s = await as("student@sch1298.ru", "student123", true);
await s.p.goto(base + "/dashboard", { waitUntil: "networkidle2" });
const student = await s.p.evaluate(() =>
  [...document.querySelectorAll("a")].filter((a) => ["/history", "/my-applications", "/rating"].some((h) => a.getAttribute("href") === h))
    .map((a) => ({ label: a.innerText.split("\n")[0], to: a.getAttribute("href") }))
);
console.log("student:", JSON.stringify(student));
await s.p.screenshot({ path: "shots/links_student.png", clip: { x: 0, y: 300, width: 390, height: 260 } });
await s.ctx.close();
await b.close();