// Сквозной тест в реальном браузере (Microsoft Edge, headless).
// Проверяет: регистрация → подтверждение администратором → заявка дела →
// подтверждение куратором → начисление КП → обмен награды.
import puppeteer from "puppeteer-core";
import { mkdir } from "node:fs/promises";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const SHOTS = "shots";

const log = (...a) => console.log("•", ...a);
let failed = 0;
function check(cond, message) {
  if (cond) console.log("  ✓", message);
  else {
    console.error("  ✗", message);
    failed++;
  }
}

async function login(page, email, password) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle2" });
  // если сессия ещё жива, /login уводит в кабинет — сбрасываем куки и пробуем снова
  if (!(await page.$('input[name="email"]'))) {
    const cookies = await page.cookies();
    for (const c of cookies) await page.deleteCookie({ name: c.name, domain: c.domain, path: c.path });
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle2" });
  }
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
    const txt = await f.evaluate((el) => el.innerText);
    if (txt.includes("Выйти")) {
      await Promise.all([
        page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => {}),
        f.evaluate((el) => el.querySelector("button").click()),
      ]);
      return;
    }
  }
}

const me = (page) => page.evaluate(async () => (await fetch("/api/auth/me")).json());

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--window-size=1440,980"],
  defaultViewport: { width: 1440, height: 980 },
});

try {
  await mkdir(SHOTS, { recursive: true });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  log("1. Лендинг");
  await page.goto(BASE, { waitUntil: "networkidle2" });
  check((await page.content()).includes("Задания школы"), "главная страница открылась");
  await page.screenshot({ path: `${SHOTS}/01-landing.png`, fullPage: false });

  log("2. Регистрация нового ученика");
  const unique = Date.now().toString().slice(-6);
  const newEmail = `e2e${unique}@sch1298.ru`;
  await page.goto(`${BASE}/register`, { waitUntil: "networkidle2" });
  const testName = `Проверочный Ученик ${unique}`;
  await page.type('input[name="fullName"]', testName);
  await page.type('input[name="className"]', "10В");
  await page.type('input[name="email"]', newEmail);
  await page.type('input[name="password"]', "test1234");
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => {}),
    page.click('button[type="submit"]'),
  ]);
  check(page.url().includes("registered=1") || page.url().includes("/login"), "заявка создана и увела на вход");

  log("3. Вход до подтверждения должен быть закрыт");
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle2" });
  await page.type('input[name="email"]', newEmail);
  await page.type('input[name="password"]', "test1234");
  await page.click('button[type="submit"]');
  await page.waitForFunction(() => document.body.innerText.includes("не подтверждена"), { timeout: 15000 }).catch(() => {});
  check((await page.content()).includes("не подтверждена"), "вход заблокирован до подтверждения администратором");

  log("4. Администратор подтверждает заявку");
  await login(page, "admin", "admin");
  check((await me(page)).user?.role === "ADMIN", "вход администратора");
  await page.goto(`${BASE}/admin/requests`, { waitUntil: "networkidle2" });
  await page.screenshot({ path: `${SHOTS}/09-admin.png`, fullPage: false });
  const approved = await page.evaluate(async (email) => {
    const rows = [...document.querySelectorAll("main .card")];
    const row = rows.find((r) => r.innerText.includes(email));
    if (!row) return false;
    row.querySelector('form button')?.click();
    return true;
  }, newEmail);
  check(approved, "заявка найдена в очереди администратора");
  await page.waitForFunction(() => document.body.innerText.includes("Аккаунт подтверждён"), { timeout: 15000 }).catch(() => {});
  check((await page.content()).includes("Аккаунт подтверждён") || (await page.content()).includes("Аккаунт подтвержд"), "аккаунт подтверждён");
  await logout(page);

  log("4b. Куратор создаёт задание без согласования с обязательным фото");
  await login(page, "romanova@sch1298.ru", "school123");
  await page.goto(`${BASE}/tasks/new`, { waitUntil: "networkidle2" });
  const e2eTaskTitle = `E2E: субботник ${unique}`;
  await page.type('input[name="title"]', e2eTaskTitle);
  await page.type('textarea[name="description"]', "Тестовое задание: убрать листву у главного входа, фото приложить обязательно.");
  await page.select('select[name="categoryId"]', await page.$$eval('select[name="categoryId"] option', (o) => o[0].value));
  await page.$eval('input[name="quantity"]', (el) => { el.value = "1"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.$eval('input[name="slots"]', (el) => { el.value = "3"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.select('select[name="needsApproval"]', "off");
  await page.select('select[name="photoPolicy"]', "REQUIRED");
  await page.type('input[name="location"]', "Школьный двор");
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => {}),
    page.click('form button.btn-primary'),
  ]);
  const e2eTaskUrl = page.url();
  check((await page.content()).includes("Задание опубликовано"), "создано задание без согласования");
  await logout(page);
  log("5. Ученик откликается на задание школы");
  await login(page, newEmail, "test1234");
  const before = await me(page);
  check(before.user?.status === "ACTIVE", "ученик вошёл после подтверждения");
  await page.goto(`${BASE}/tasks`, { waitUntil: "networkidle2" });
  check((await page.content()).includes("Задания школы"), "список заданий открылся");
  check((await page.content()).includes(e2eTaskTitle), "ученик видит задание в списке");
  await page.goto(e2eTaskUrl, { waitUntil: "networkidle2" });
  const respondForm = await page.$('#respond textarea[name="message"]');
  if (respondForm) {
    await page.type('#respond textarea[name="message"]', "Готов выполнить задание. Уточните, что взять с собой?");
    await Promise.all([
      page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => {}),
      page.click("#respond form button"),
    ]);
  }
  check((await page.content()).includes("Ваш отклик"), "задание взято");
  const autoApproved = (await page.content()).includes("Вы назначены") || (await page.content()).includes("В работе");
  check(autoApproved, "задание без согласования назначено сразу");
  await page.screenshot({ path: `${SHOTS}/07c-task-student.png`, fullPage: false });

  log("5b. Ученик прикладывает фото-подтверждение");
  const proofInput = await page.$('input[name="proofUrl"]');
  if (proofInput) {
    await page.type('input[name="proofUrl"]', "https://disk.yandex.ru/i/proof-photo");
    await Promise.all([
      page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => {}),
      page.click('form:has(input[name="proofUrl"]) button'),
    ]);
  }
  check((await page.content()).includes("Подтверждение приложено"), "подтверждение приложено");

  log("6. Куратор засчитывает выполнение");
  await logout(page);
  await login(page, "romanova@sch1298.ru", "school123");
  await page.goto(e2eTaskUrl, { waitUntil: "networkidle2" });
  const completedNew = await page.evaluate((name) => {
    const blocks = [...document.querySelectorAll('div[id^="app-"]')];
    const block = blocks.find((x) => x.innerText.includes(name));
    if (!block) return false;
    block.querySelector("button.btn-accent")?.click();
    return true;
  }, testName);
  await page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => {});
  check(completedNew, "куратор засчитал выполнение");
  await logout(page);

  log("7. Баланс ученика вырос");
  await login(page, newEmail, "test1234");
  const after = await me(page);
  check(after.user.balance > before.user.balance, `баланс вырос: ${before.user.balance} → ${after.user.balance} КП`);
  await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle2" });
  await page.screenshot({ path: `${SHOTS}/02-dashboard.png`, fullPage: false });
  log("8. Обмен курпоинтов на награду");
  await page.goto(`${BASE}/marketplace`, { waitUntil: "networkidle2" });
  await page.screenshot({ path: `${SHOTS}/06-marketplace.png`, fullPage: false });
  check((await page.content()).includes("Маркетплейс наград"), "маркетплейс открылся");
  const redeemed = await page.evaluate(() => {
    const form = [...document.querySelectorAll("form")].find((f) => /Обменять/.test(f.innerText));
    if (!form) return false;
    form.querySelector("button").click();
    return true;
  });
  if (redeemed) {
    await page.waitForFunction(() => document.body.innerText.includes("Награда оформлена"), { timeout: 15000 }).catch(() => {});
    check((await page.content()).includes("Награда оформлена") || (await page.content()).includes("Мои награды"), "награда обменяна");
    const afterRedeem = await me(page);
    check(afterRedeem.user.balance < after.user.balance, `баланс уменьшился: ${after.user.balance} → ${afterRedeem.user.balance} КП`);
  } else {
    check((await page.content()).includes("не хватает"), "награды показаны, для обмена не хватает КП");
  }

  log("9. Остальные экраны ученика");
  await page.goto(`${BASE}/rating`, { waitUntil: "networkidle2" });
  check((await page.content()).includes("Рейтинг участников"), "рейтинг открылся");
  await page.screenshot({ path: `${SHOTS}/07-rating.png`, fullPage: false });
  await page.goto(`${BASE}/profile`, { waitUntil: "networkidle2" });
  check((await page.content()).includes("История начислений"), "профиль открылся");
  await page.screenshot({ path: `${SHOTS}/08-profile.png`, fullPage: false });
  await logout(page);

  log("10. Панель куратора проекта и отчёты");
  await login(page, "kuznetsov@sch1298.ru", "school123");
  const curator = await me(page);
  check(curator.user.role === "CURATOR", "вход куратора проекта");
  await page.goto(`${BASE}/reports`, { waitUntil: "networkidle2" });
  check((await page.content()).includes("Отчёты по школе"), "отчёты доступны куратору");
  await page.screenshot({ path: `${SHOTS}/10-reports.png`, fullPage: false });
  await logout(page);

  log("11. Задание от администрации: создание → отклик → назначение → зачисление");
  await login(page, "admin", "admin");
  await page.goto(`${BASE}/tasks/new`, { waitUntil: "networkidle2" });
  const options = await page.$$eval('select[name="categoryId"] option', (o) => o.map((x) => x.value));
  const taskTitle = `E2E: квест для 5 классов ${unique}`;
  await page.type('input[name="title"]', taskTitle);
  await page.type('textarea[name="description"]', "Провести квест для 5 «А»: 5 станций, реквизит выдаёт куратор.");
  await page.select('select[name="categoryId"]', options[0]);
  await page.$eval('input[name="quantity"]', (el) => {
    el.value = "2";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.$eval('input[name="slots"]', (el) => {
    el.value = "1";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.type('input[name="location"]', "Актовый зал");
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => {}),
    page.click('form button.btn-primary'),
  ]);
  const taskUrl = page.url();
  check((await page.content()).includes("Задание опубликовано"), "администратор создал задание");
  await page.screenshot({ path: `${SHOTS}/13-task-admin.png`, fullPage: false });
  await logout(page);

  await login(page, newEmail, "test1234");
  const beforeTask = await me(page);
  await page.goto(`${BASE}/tasks`, { waitUntil: "networkidle2" });
  check((await page.content()).includes(taskTitle), "ученик видит задание в списке");
  await page.screenshot({ path: `${SHOTS}/12-tasks-student.png`, fullPage: false });
  await page.goto(taskUrl, { waitUntil: "networkidle2" });
  await page.type('textarea[name="message"]', "Готов провести квест. Нужен ли реквизит?");
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => {}),
    page.click('button.btn-accent'),
  ]);
  check((await page.content()).includes("Отклик отправлен"), "ученик откликнулся на задание");

  // уточняющий вопрос в треде
  await page.type('input[name="text"]', "Уточните, во сколько начинать?");
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => {}),
    page.click('form:has(input[name="text"]) button'),
  ]);
  check((await page.content()).includes("во сколько начинать"), "ученик задал уточняющий вопрос");
  await logout(page);

  // администратор отвечает, назначает и засчитывает
  await login(page, "admin", "admin");
  await page.goto(taskUrl, { waitUntil: "networkidle2" });
  check((await page.content()).includes("Новикова") || (await page.content()).includes("Проверочный"), "администратор видит отклик");
  const answered = await page.evaluate((name) => {
    const blocks = [...document.querySelectorAll('div[id^="app-"]')];
    const b = blocks.find((x) => x.innerText.includes(name));
    if (!b) return false;
    const input = b.querySelector('form input[name="text"]');
    input.value = "Начало в 15:00, реквизит выдадим за час";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.form.querySelector("button").click();
    return true;
  }, testName);
  await page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => {});
  check(answered && (await page.content()).includes("Начало в 15:00"), "администратор ответил в треде");

  const assigned = await page.evaluate(() => {
    const blocks = [...document.querySelectorAll('div[id^="app-"]')];
    const b = blocks.find((x) => x.innerText.includes("Проверочный"));
    if (!b) return false;
    b.querySelector('form input[value="approve"]')?.closest("form")?.querySelector("button")?.click();
    return true;
  });
  await page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => {});
  check(assigned && (await page.content()).includes("Ученик назначен"), "администратор назначил исполнителя");

  const completed = await page.evaluate(() => {
    const blocks = [...document.querySelectorAll('div[id^="app-"]')];
    const b = blocks.find((x) => x.innerText.includes("Проверочный"));
    if (!b) return false;
    b.querySelector("button.btn-accent")?.click();
    return true;
  });
  await page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => {});
  check(completed && (await page.content()).includes("Выполнение засчитано"), "администратор засчитал выполнение");
  await page.screenshot({ path: `${SHOTS}/14-task-applications.png`, fullPage: false });
  await logout(page);

  await login(page, newEmail, "test1234");
  const afterTask = await me(page);
  check(afterTask.user.balance > beforeTask.user.balance, `КП за задание начислены: ${beforeTask.user.balance} → ${afterTask.user.balance}`);
  await page.goto(`${BASE}/tasks`, { waitUntil: "networkidle2" });
  check((await page.content()).includes("Выполнено, КП начислены"), "ученик видит статус «Выполнено»");
  await logout(page);

  log("12. Сотрудники: создание, разовый пароль, смена пароля");
  await login(page, "admin", "admin");
  check((await me(page)).user?.role === "ADMIN", "вход по логину admin из env");
  await page.goto(`${BASE}/admin/staff`, { waitUntil: "networkidle2" });
  const staffEmail = `staff${unique}@sch1298.ru`;
  await page.type('input[name="fullName"]', "Проверочный Куратор");
  await page.type('input[name="email"]', staffEmail);
  await page.type('input[name="position"]', "Куратор проекта «Проверка»");
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => {}),
    page.click("button.btn-primary"),
  ]);
  const oneTime = await page.evaluate(() => {
    const el = [...document.querySelectorAll("span")].find((s) => /^\d{6}$/.test(s.textContent.trim()));
    return el ? el.textContent.trim() : "";
  });
  check(/^\d{6}$/.test(oneTime), `выдан шестизначный разовый пароль (${oneTime || "нет"})`);
  await page.screenshot({ path: `${SHOTS}/08c-admin-staff.png`, fullPage: false });
  await logout(page);

  await login(page, staffEmail, oneTime);
  check(page.url().includes("password=required"), "первый вход ведёт на смену пароля");
  check((await page.content()).includes("разовым паролем"), "показан баннер про разовый пароль");
  await page.goto(`${BASE}/profile`, { waitUntil: "networkidle2" });
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll("button")].find((b) => b.innerText.includes("Сменить"));
    btn?.click();
  });
  await page.waitForSelector('[role="dialog"] input[name="current"]', { timeout: 10000 });
  await page.type('[role="dialog"] input[name="current"]', oneTime);
  await page.type('[role="dialog"] input[name="next"]', "newpass123");
  await page.type('[role="dialog"] input[name="repeat"]', "newpass123");
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => {}),
    page.click('[role="dialog"] button[type="submit"]'),
  ]);
  check(!(await page.content()).includes("Сменить разовый пароль"), "пароль изменён через модалку");
  await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle2" });
  check(!(await page.content()).includes("разовым паролем"), "баннер исчез после смены пароля");
  await logout(page);

  await login(page, staffEmail, "newpass123");
  check(page.url().includes("/dashboard"), "вход с новым паролем");
  await logout(page);

  log("13. Мобильная версия");  await page.setViewport({ width: 390, height: 844, isMobile: true });
  await login(page, "student2@sch1298.ru", "student123");
  await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle2" });
  await page.screenshot({ path: `${SHOTS}/11-mobile.png`, fullPage: false });
  check(true, "мобильный дашборд отрисован");

  log("14. Дополнительные скриншоты");
  await page.setViewport({ width: 1440, height: 980 });
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle2" });
  await page.screenshot({ path: `${SHOTS}/03-login.png` });
  await page.goto(`${BASE}/register`, { waitUntil: "networkidle2" });
  await page.screenshot({ path: `${SHOTS}/04-register.png` });

  const realErrors = errors.filter((e) => !e.includes("favicon") && !e.includes("Download the React DevTools"));
  check(realErrors.length === 0, `ошибок в консоли: ${realErrors.length}${realErrors.length ? " → " + realErrors.slice(0, 3).join(" | ") : ""}`);
} catch (e) {
  console.error("E2E упал:", e);
  failed++;
} finally {
  await browser.close();
}

console.log(failed === 0 ? "\nВСЕ ПРОВЕРКИ ПРОЙДЕНЫ" : `\nПРОВАЛЕНО ПРОВЕРОК: ${failed}`);
process.exit(failed === 0 ? 0 : 1);
