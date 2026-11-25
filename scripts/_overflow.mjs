import puppeteer from "puppeteer-core";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const base = "http://127.0.0.1:3000";
const b = await puppeteer.launch({ executablePath: EDGE, headless: "new", args: ["--no-sandbox"] });
const ctx = await b.createBrowserContext();
const p = await ctx.newPage();
await p.setViewport({ width: 1024, height: 768 });
await p.goto(base + "/login", { waitUntil: "networkidle2" });
console.log("login scrollWidth:", await p.evaluate(() => document.documentElement.scrollWidth));
await p.type('input[name="email"]', "student@sch1298.ru");
await p.type('input[name="password"]', "student123");
await p.click('button[type="submit"]');
await new Promise((r) => setTimeout(r, 2500));
for (const path of ["/dashboard", "/tasks", "/marketplace", "/rating"]) {
  await p.goto(base + path, { waitUntil: "networkidle2" });
  const info = await p.evaluate(() => {
    const vw = window.innerWidth;
    const bad = [...document.querySelectorAll("body *")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.right > vw + 1;
      })
      .slice(0, 4)
      .map((el) => ({ tag: el.tagName, cls: String(el.className).slice(0, 70), right: Math.round(el.getBoundingClientRect().right) }));
    return { scrollWidth: document.documentElement.scrollWidth, vw, bad };
  });
  console.log(path, JSON.stringify(info));
}
await ctx.close();
await b.close();