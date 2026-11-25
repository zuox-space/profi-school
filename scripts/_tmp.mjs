import puppeteer from "puppeteer-core";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const b = await puppeteer.launch({ executablePath: EDGE, headless: "new", args: ["--no-sandbox"] });
const p = await b.newPage();
const errors = [];
p.on("pageerror", (e) => errors.push(String(e).slice(0, 120)));
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await p.goto("http://127.0.0.1:3000/login", { waitUntil: "networkidle2" });
await p.type('input[name="email"]', "student@sch1298.ru");
await p.type('input[name="password"]', "student123");
await p.click('button[type="submit"]');
await new Promise((r) => setTimeout(r, 2500));
await p.goto("http://127.0.0.1:3000/tasks", { waitUntil: "networkidle2" });
const href = await p.evaluate(() => [...document.querySelectorAll("a[href^='/tasks/']")].find((a) => /субботник/i.test(a.innerText))?.getAttribute("href"));
await p.goto(`http://127.0.0.1:3000${href}`, { waitUntil: "networkidle2" });
const before = await p.evaluate(() => ({
  saveBtn: Boolean(document.querySelector('button[aria-label="Сохранить фото"]')),
  submitDisabled: [...document.querySelectorAll("button")].find((b) => b.innerText.includes("Отправить на проверку"))?.disabled,
  caption: document.body.innerText.includes("Фото уже сохранено"),
}));
const input = await p.$('input[type="file"]');
await input.uploadFile("C:\\Users\\kiryx\\OneDrive\\Рабочий стол\\NewProject\\kurpoints\\scripts\\_avatar_src.png");
await new Promise((r) => setTimeout(r, 700));
const afterPick = await p.evaluate(() => ({
  submitDisabled: [...document.querySelectorAll("button")].find((b) => b.innerText.includes("Отправить на проверку"))?.disabled,
}));
await p.screenshot({ path: "shots/122-proof-one-step.png", clip: { x: 0, y: 300, width: 390, height: 400 } });
// отправляем на проверку сразу с фото
await p.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.innerText.includes("Отправить на проверку"))?.click());
await new Promise((r) => setTimeout(r, 4000));
const after = await p.evaluate(() => ({
  url: location.href,
  status: document.body.innerText.includes("Отправлено на проверку"),
  hasFileInput: Boolean(document.querySelector('input[type="file"]')),
  proofImg: Boolean(document.querySelector('img[src^="/uploads/proofs/"]')),
  toast: document.querySelector("[data-sonner-toast]")?.innerText.replace(/\n/g, " "),
}));
console.log(JSON.stringify({ before, afterPick, after }));
await p.screenshot({ path: "shots/123-proof-submitted.png", clip: { x: 0, y: 300, width: 390, height: 380 } });
console.log("errors:", errors.length ? errors : "нет");
await b.close();