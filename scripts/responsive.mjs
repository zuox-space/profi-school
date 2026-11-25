// Аудит адаптива: горизонтальный скролл, мелкий шрифт, мелкие тап-таргеты.
// Запуск: node scripts/responsive.mjs [--shots]
import puppeteer from "puppeteer-core";
import { mkdir } from "node:fs/promises";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const SHOTS = "shots/responsive";
const WANT_SHOTS = process.argv.includes("--shots");

const VIEWPORTS = [
  { name: "375-iphone", width: 375, height: 812, mobile: true },
  { name: "390-android", width: 390, height: 844, mobile: true },
  { name: "768-tablet", width: 768, height: 1024, mobile: false },
  { name: "1024-laptop", width: 1024, height: 768, mobile: false },
  { name: "1440-desktop", width: 1440, height: 900, mobile: false },
  { name: "1920-wide", width: 1920, height: 1080, mobile: false },
];

const GUEST_PAGES = ["/", "/login", "/register"];
const STUDENT_PAGES = ["/dashboard", "/deeds", "/tasks", "/marketplace", "/rating", "/profile"];
const ADMIN_PAGES = ["/admin/requests", "/admin/users", "/admin/rates", "/admin/awards", "/tasks", "/deeds/queue", "/reports"];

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

function auditPage() {
  const vw = document.documentElement.clientWidth;
  const overflowX = document.documentElement.scrollWidth - vw;

  const visible = (el) => {
    const s = getComputedStyle(el);
    if (s.display === "none" || s.visibility === "hidden" || s.opacity === "0") return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  // элементы внутри горизонтальных скроллеров (навигация, таблицы) — не баг
  const inScroller = (el) => {
    let p = el.parentElement;
    while (p && p !== document.body) {
      const s = getComputedStyle(p);
      if ((s.overflowX === "auto" || s.overflowX === "scroll") && p.scrollWidth > p.clientWidth + 1) return true;
      p = p.parentElement;
    }
    return false;
  };

  const overflowing = [];
  document.querySelectorAll("body *").forEach((el) => {
    if (!visible(el) || inScroller(el)) return;
    const r = el.getBoundingClientRect();
    if (r.right > vw + 1.5) {
      overflowing.push({
        tag: el.tagName.toLowerCase(),
        cls: typeof el.className === "string" ? el.className.slice(0, 70) : "",
        over: Math.round(r.right - vw),
        text: (el.innerText || "").replace(/\s+/g, " ").slice(0, 40),
      });
    }
  });

  const small = [];
  document.querySelectorAll("body *").forEach((el) => {
    if (!visible(el)) return;
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < 12) small.push({ size, text: (el.innerText || "").replace(/\s+/g, " ").slice(0, 40) });
  });

  const tiny = [];
  document.querySelectorAll("a, button").forEach((el) => {
    if (!visible(el)) return;
    // инлайн-ссылки внутри текста — исключение по WCAG 2.5.8
    const inlineInText = el.tagName === "A" && getComputedStyle(el).display === "inline";
    if (inlineInText) return;
    const r = el.getBoundingClientRect();
    if (r.height < 32) {
      tiny.push({ tag: el.tagName.toLowerCase(), w: Math.round(r.width), h: Math.round(r.height), text: (el.innerText || "").replace(/\s+/g, " ").slice(0, 30) });
    }
  });

  return {
    overflowX,
    overflowing: overflowing.slice(0, 5),
    smallCount: small.length,
    small: small.slice(0, 4),
    tinyCount: tiny.length,
    tiny: tiny.slice(0, 4),
  };
}

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const report = [];
try {
  if (WANT_SHOTS) await mkdir(SHOTS, { recursive: true });
  const page = await browser.newPage();

  const visit = async (vp, who, path) => {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2" });
    const res = await page.evaluate(auditPage);
    report.push({ vp: vp.name, who, path, ...res });
    if (WANT_SHOTS && vp.mobile && ["/dashboard", "/marketplace", "/tasks", "/admin/users"].includes(path)) {
      await page.screenshot({ path: `${SHOTS}/${vp.name}${path.replace(/\//g, "-")}-${who}.png` });
    }
  };

  for (const vp of VIEWPORTS) {
    await page.setViewport({ width: vp.width, height: vp.height, isMobile: vp.mobile, deviceScaleFactor: 1 });

    for (const path of GUEST_PAGES) await visit(vp, "guest", path);

    await login(page, "student1@sch1298.ru", "student123");
    for (const path of STUDENT_PAGES) await visit(vp, "student", path);
    await logout(page);

    await login(page, "admin@sch1298.ru", "admin123");
    for (const path of ADMIN_PAGES) await visit(vp, "admin", path);
    await logout(page);
  }
} finally {
  await browser.close();
}

const bad = report.filter((r) => r.overflowX > 1 || r.overflowing.length > 0);
for (const r of bad) {
  console.log(`\n✗ ${r.vp} ${r.who} ${r.path}: скролл +${r.overflowX}px`);
  r.overflowing.forEach((o) => console.log(`    ${o.tag}.${o.cls} → +${o.over}px «${o.text}»`));
}

const small = report.filter((r) => r.smallCount > 0);
if (small.length) {
  console.log(`\nМелкий шрифт (<12px): ${small.length} страниц`);
  small.slice(0, 10).forEach((r) => console.log(`  ${r.vp} ${r.path}: ${r.smallCount} шт., напр. ${r.small[0]?.size}px «${r.small[0]?.text}»`));
}

const tiny = report.filter((r) => r.tinyCount > 0);
if (tiny.length) {
  console.log(`\nТап-таргеты <32px по высоте: ${tiny.length} страниц`);
  tiny.slice(0, 10).forEach((r) => console.log(`  ${r.vp} ${r.path}: ${r.tinyCount} шт., напр. ${r.tiny[0]?.tag} ${r.tiny[0]?.w}×${r.tiny[0]?.h} «${r.tiny[0]?.text}»`));
}

console.log(`\nПроверок: ${report.length}; страниц с горизонтальным скроллом: ${bad.length}`);
process.exit(bad.length === 0 ? 0 : 1);
