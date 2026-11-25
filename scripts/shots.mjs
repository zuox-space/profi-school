// Скриншоты для документации и презентации — без изменения данных.
import puppeteer from "puppeteer-core";
import { mkdir } from "node:fs/promises";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const OUT = "shots";

async function login(page, email, password) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle2" });
  await page.type('input[name="email"]', email);
  await page.type('input[name="password"]', password);
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => {}),
    page.click('button[type="submit"]'),
  ]);
  await page.waitForFunction(() => !location.pathname.startsWith("/login"), { timeout: 20000 }).catch(() => {});
}

async function logout(page) {
  await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle2" });
  const forms = await page.$$("form");
  for (const f of forms) {
    if ((await f.evaluate((el) => el.innerText)).includes("Выйти")) {
      await Promise.all([
        page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => {}),
        f.evaluate((el) => el.querySelector("button").click()),
      ]);
      return;
    }
  }
}

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: "new",
  args: ["--no-sandbox", "--window-size=1440,980"],
  defaultViewport: { width: 1440, height: 980 },
});

await mkdir(OUT, { recursive: true });
const page = await browser.newPage();

await page.goto(BASE, { waitUntil: "networkidle2" });
await page.screenshot({ path: `${OUT}/01-landing.png` });

await page.goto(`${BASE}/register`, { waitUntil: "networkidle2" });
await page.screenshot({ path: `${OUT}/02-register.png` });

await login(page, "student1@sch1298.ru", "student123");
await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle2" });
await page.screenshot({ path: `${OUT}/03-dashboard.png` });

await page.goto(`${BASE}/deeds`, { waitUntil: "networkidle2" });
await page.screenshot({ path: `${OUT}/04-deeds.png`, fullPage: true });

await page.goto(`${BASE}/marketplace`, { waitUntil: "networkidle2" });
await page.screenshot({ path: `${OUT}/05-marketplace.png` });

await page.goto(`${BASE}/rating`, { waitUntil: "networkidle2" });
await page.screenshot({ path: `${OUT}/06-rating.png` });

await page.goto(`${BASE}/profile`, { waitUntil: "networkidle2" });
await page.screenshot({ path: `${OUT}/07-profile.png` });

await page.goto(`${BASE}/tasks`, { waitUntil: "networkidle2" });
await page.screenshot({ path: `${OUT}/07b-tasks.png` });

const questHref = await page.evaluate(() => {
  const links = [...document.querySelectorAll('a[href^="/tasks/"]')];
  const target = links.find((a) => a.innerText.includes("Провести квест")) || links[0];
  return target ? target.getAttribute("href") : null;
});
if (questHref) {
  await page.goto(`${BASE}${questHref}`, { waitUntil: "networkidle2" });
  await page.screenshot({ path: `${OUT}/07c-task-student.png` });
}

await logout(page);
await login(page, "admin@sch1298.ru", "admin123");
await page.goto(`${BASE}/admin/requests`, { waitUntil: "networkidle2" });
await page.screenshot({ path: `${OUT}/08-admin-requests.png` });
await page.goto(`${BASE}/admin/users`, { waitUntil: "networkidle2" });
await page.screenshot({ path: `${OUT}/08b-admin-users.png` });
await page.goto(`${BASE}/admin/rates`, { waitUntil: "networkidle2" });
await page.screenshot({ path: `${OUT}/09-admin-rates.png` });
await page.goto(`${BASE}/admin/awards`, { waitUntil: "networkidle2" });
await page.screenshot({ path: `${OUT}/09b-admin-awards.png` });

await page.goto(`${BASE}/reports`, { waitUntil: "networkidle2" });
await page.screenshot({ path: `${OUT}/10-reports.png` });

await page.goto(`${BASE}/tasks`, { waitUntil: "networkidle2" });
const taskHref = await page.evaluate(() => {
  const links = [...document.querySelectorAll('a[href^="/tasks/"]')];
  const target = links.find((a) => a.innerText.includes("Провести квест")) || links[0];
  return target ? target.getAttribute("href") : null;
});
if (taskHref) {
  await page.goto(`${BASE}${taskHref}`, { waitUntil: "networkidle2" });
  await page.screenshot({ path: `${OUT}/10b-task-admin.png` });
}
await logout(page);

await login(page, "romanova@sch1298.ru", "school123");
await page.goto(`${BASE}/deeds/queue`, { waitUntil: "networkidle2" });
await page.screenshot({ path: `${OUT}/11-queue.png` });

await page.setViewport({ width: 390, height: 844, isMobile: true });
await page.goto(`${BASE}/deeds/queue`, { waitUntil: "networkidle2" });
await page.screenshot({ path: `${OUT}/12-queue-mobile.png` });

await browser.close();
console.log("screenshots ready");
