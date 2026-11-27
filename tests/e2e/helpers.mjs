import puppeteer from "puppeteer-core";

export const BASE = process.env.E2E_BASE || "http://127.0.0.1:3000";
// чтобы прогнать тесты против https-dev: E2E_BASE=https://127.0.0.1:3000
export const INSECURE = BASE.startsWith("https:");
export const EDGE =
  process.env.E2E_EDGE || "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";

export const ACCOUNTS = {
  student: { email: "student@sch1298.ru", password: "student123" },
  curator: { email: "curator@sch1298.ru", password: "curator123" },
  admin: { email: "admin@sch1298.ru", password: "admin" },
};

export async function launch() {
  return puppeteer.launch({
    executablePath: EDGE,
    headless: "new",
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      ...(INSECURE ? ["--ignore-certificate-errors"] : []),
    ],
    acceptInsecureCerts: INSECURE,
  });
}

/** Изолированная сессия (свой cookie-jar) и вход под ролью. */
export async function loginAs(browser, role, { mobile = true } = {}) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(`page: ${String(e).slice(0, 160)}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("favicon")) errors.push(`console: ${m.text().slice(0, 160)}`);
  });

  await page.setViewport(
    mobile ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1440, height: 960 },
  );

  const account = ACCOUNTS[role];
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle2" });
  await page.type('input[name="email"]', account.email);
  await page.type('input[name="password"]', account.password);
  await Promise.all([
    page.click('button[type="submit"]'),
    page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => null),
  ]);
  await new Promise((r) => setTimeout(r, 1200));

  return { context, page, errors, close: () => context.close() };
}

/** Текст первого тоста sonner или null. */
export async function lastToast(page) {
  return page.evaluate(() => {
    const toast = document.querySelector("[data-sonner-toast]");
    return toast ? toast.innerText.replace(/\n+/g, " ").trim() : null;
  });
}

export async function text(page) {
  return page.evaluate(() => document.body.innerText || "");
}

export async function visit(page, path) {
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2" });
  await new Promise((r) => setTimeout(r, 500));
  return page.url().replace(BASE, "");
}
