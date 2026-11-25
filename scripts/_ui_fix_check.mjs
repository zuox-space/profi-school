import puppeteer from "puppeteer-core";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const base = "http://127.0.0.1:3000";
const b = await puppeteer.launch({ executablePath: EDGE, headless: "new", args: ["--no-sandbox"] });
async function as(email, pass) {
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.goto(base + "/login", { waitUntil: "networkidle2" });
  await p.type('input[name="email"]', email);
  await p.type('input[name="password"]', pass);
  await p.click('button[type="submit"]');
  await new Promise((r) => setTimeout(r, 2500));
  return { ctx, p };
}
const a = await as("admin@sch1298.ru", "admin");
await a.p.goto(base + "/admin/levels", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 500));
const nameInput = await a.p.evaluate(() => {
  const el = document.querySelector('input[name="name"]');
  const r = el.getBoundingClientRect();
  return { w: Math.round(r.width), value: el.value };
});
console.log("level name input:", JSON.stringify(nameInput));
await a.p.screenshot({ path: "shots/audit3_levels.png", fullPage: true });
await a.ctx.close();
const c = await as("curator@sch1298.ru", "curator123");
await c.p.goto(base + "/dashboard", { waitUntil: "networkidle2" });
const cols = await c.p.evaluate(() => {
  const grid = [...document.querySelectorAll("div")].find((d) => d.className.includes("grid-cols-3") && d.innerText.includes("Открытых"));
  return grid ? getComputedStyle(grid).gridTemplateColumns : null;
});
console.log("summary columns:", cols);
await c.p.screenshot({ path: "shots/audit3_curator.png", clip: { x: 0, y: 100, width: 390, height: 520 } });
await c.ctx.close();
await b.close();