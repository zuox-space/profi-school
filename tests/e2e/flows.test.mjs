import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import { PrismaClient } from "@prisma/client";
import { BASE, lastToast, launch, loginAs, text, visit } from "./helpers.mjs";

// dev-сервер на https использует самоподписанный сертификат — разрешаем fetch к нему
if (BASE.startsWith("https:")) process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

const prisma = new PrismaClient();
const suffix = () => Math.random().toString(36).slice(2, 8);

let browser;
const fixtures = { tasks: [], awards: [], categories: [] };
let seededStudent;

before(async () => {
  browser = await launch();
  seededStudent = await prisma.user.findUniqueOrThrow({ where: { email: "student@sch1298.ru" } });
});

after(async () => {
  await prisma.taskMessage.deleteMany({ where: { application: { taskId: { in: fixtures.tasks } } } });
  await prisma.taskApplication.deleteMany({ where: { taskId: { in: fixtures.tasks } } });
  await prisma.task.deleteMany({ where: { id: { in: fixtures.tasks } } });
  await prisma.category.deleteMany({ where: { id: { in: fixtures.categories } } });
  await prisma.redemption.deleteMany({ where: { userId: seededStudent.id, awardId: { in: fixtures.awards } } });
  await prisma.transaction.deleteMany({ where: { userId: seededStudent.id, redemptionId: { not: null } } });
  await prisma.award.deleteMany({ where: { id: { in: fixtures.awards } } });
  await prisma.$disconnect();
  await browser?.close();
});

async function makeTask({ points = 100, slots = 1 } = {}) {
  const staff = await prisma.user.findFirstOrThrow({ where: { role: "ADMIN" }, orderBy: { createdAt: "asc" } });
  const category = await prisma.category.create({
    data: { code: `e2e-${suffix()}`, title: "E2E категория", unitLabel: "задание", pointsPerUnit: points },
  });
  fixtures.categories.push(category.id);
  const task = await prisma.task.create({
    data: {
      title: `E2E задание ${suffix()}`,
      description: "Задание для сквозного теста",
      points,
      slots,
      eventDate: new Date(Date.now() + 86_400_000),
      categoryId: category.id,
      createdById: staff.id,
      status: "OPEN",
      photoPolicy: "OPTIONAL",
      needsApproval: true,
    },
  });
  fixtures.tasks.push(task.id);
  return task;
}

async function makeAward({ price = 100, stock = 3, titlePrefix = "E2E награда" } = {}) {
  const award = await prisma.award.create({
    data: {
      title: `${titlePrefix} ${suffix()}`,
      description: "Награда для сквозного теста",
      price,
      stock,
      emoji: "🎁",
      isActive: true,
    },
  });
  fixtures.awards.push(award.id);
  return award;
}

test("ученик: кабинет, задания, карточка задания открываются без ошибок", async () => {
  const s = await loginAs(browser, "student");

  assert.equal(await visit(s.page, "/dashboard"), "/dashboard");
  const dashboard = (await text(s.page)).toLowerCase();
  assert.ok(dashboard.includes("мой баланс"), "на кабинете есть блок баланса");

  assert.equal(await visit(s.page, "/tasks"), "/tasks");
  assert.ok((await text(s.page)).includes("Задания школы"));

  const href = await s.page.evaluate(() => {
    const link = [...document.querySelectorAll("a[href^='/tasks/']")].find((a) => a.getAttribute("href") !== "/tasks/new" && a.innerText.trim().length > 0);
    return link ? link.getAttribute("href") : null;
  });
  assert.ok(href, "в списке есть хотя бы одно задание");
  await visit(s.page, href);
  assert.ok((await text(s.page)).toLowerCase().includes("описание"), "карточка задания отрисована");

  assert.deepEqual(s.errors, [], "нет ошибок в консоли");
  await s.close();
});

test("куратор: зачёт задания начисляет курпоинты и меняет статус", async () => {
  const task = await makeTask({ points: 100 });
  const balanceBefore = seededStudent.balance;
  const earnedBefore = seededStudent.totalEarned;
  const application = await prisma.taskApplication.create({
    data: { taskId: task.id, studentId: seededStudent.id, status: "SUBMITTED", proofUrl: "/uploads/demo-proof.png" },
  });

  const c = await loginAs(browser, "curator");
  await visit(c.page, `/applications/${application.id}`);
  assert.ok((await text(c.page)).includes("Отклик на задание"), "открылась страница отклика");

  const pressed = await c.page.evaluate(() => {
    const form = [...document.querySelectorAll("form")].find((f) => /Засчитать/i.test(f.innerText));
    const button = form?.querySelector("button");
    if (!button) return false;
    button.click();
    return true;
  });
  assert.ok(pressed, "кнопка «Засчитать» найдена");
  await new Promise((r) => setTimeout(r, 3000));

  const toast = await lastToast(c.page);
  assert.ok(toast && /засчитан|КП/i.test(toast), `тост об успехе: ${toast}`);

  const fresh = await prisma.user.findUniqueOrThrow({ where: { id: seededStudent.id } });
  assert.equal(fresh.balance, balanceBefore + 100, "баланс увеличен на 100");
  assert.equal(fresh.totalEarned, earnedBefore + 100);

  const app = await prisma.taskApplication.findFirstOrThrow({ where: { taskId: task.id } });
  assert.equal(app.status, "COMPLETED");
  const accruals = await prisma.transaction.count({ where: { applicationId: app.id, type: "ACCRUAL" } });
  assert.equal(accruals, 1, "ровно одно начисление");

  await c.close();
});

test("проверка обязательна: назначенное задание нельзя засчитать без отправки", async () => {
  const task = await makeTask({ points: 70 });
  const application = await prisma.taskApplication.create({
    data: { taskId: task.id, studentId: seededStudent.id, status: "APPROVED" },
  });

  const c = await loginAs(browser, "curator");
  await visit(c.page, `/applications/${application.id}`);
  assert.ok((await text(c.page)).includes("Отклик на задание"), "открылась страница отклика");

  const ui = await c.page.evaluate(() => ({
    hasAccrue: [...document.querySelectorAll("button")].some((b) => /Засчитать/i.test(b.innerText)),
    hasNoShow: [...document.querySelectorAll("button")].some((b) => /Не выполнил/i.test(b.innerText)),
    hint: document.body.innerText.includes("Ждём выполнение"),
  }));
  assert.equal(ui.hasAccrue, false, "кнопки «Засчитать» для назначенного нет");
  assert.equal(ui.hasNoShow, true, "кнопка «Не выполнил» доступна");
  assert.equal(ui.hint, true, "есть подсказка, что ждём отправку");

  const balanceBefore = (await prisma.user.findUniqueOrThrow({ where: { id: seededStudent.id } })).balance;
  assert.equal(balanceBefore, (await prisma.user.findUniqueOrThrow({ where: { id: seededStudent.id } })).balance);

  await c.close();
});

test("магазин: обмен списывает курпоинты, выдаёт код и уменьшает остаток", async () => {
  await prisma.user.update({ where: { id: seededStudent.id }, data: { balance: 300 } });
  const award = await makeAward({ price: 100, stock: 3 });

  const s = await loginAs(browser, "student");
  await visit(s.page, "/marketplace");

  // ждём, пока витрина отрисуется (dev-сервер может компилировать страницу)
  await s.page.waitForSelector(`input[name="awardId"][value="${award.id}"]`, { timeout: 20_000 });
  const available = await s.page.evaluate(() => [...document.querySelectorAll("button")].some((b) => b.innerText.trim() === "Обменять"));
  assert.ok(available, "для доступной награды есть кнопка «Обменять»");

  // находим форму обмена именно нашей награды по скрытому awardId
  const clicked = await s.page.evaluate((awardId) => {
    const form = [...document.querySelectorAll("form")].find((f) => f.querySelector(`input[name="awardId"][value="${awardId}"]`));
    const button = form?.querySelector("button");
    if (!button) return false;
    button.click();
    return true;
  }, award.id);
  assert.ok(clicked, "кнопка обмена нашей награды найдена");
  await new Promise((r) => setTimeout(r, 700));

  const confirmed = await s.page.evaluate(() => {
    const dialog = document.querySelector("[role='dialog']");
    const button = dialog ? [...dialog.querySelectorAll("button")].find((b) => /Да, обменять/i.test(b.innerText)) : null;
    if (!button) return false;
    button.click();
    return true;
  });
  assert.ok(confirmed, "подтверждение обмена показано");
  await new Promise((r) => setTimeout(r, 3500));

  const fresh = await prisma.user.findUniqueOrThrow({ where: { id: seededStudent.id } });
  assert.equal(fresh.balance, 200, "списано ровно 100 КП");

  const redemption = await prisma.redemption.findFirst({ where: { userId: seededStudent.id, awardId: award.id } });
  assert.ok(redemption, "создана запись обмена");
  assert.match(redemption.code, /^КП-[A-Z2-9]{5}$/, "код формата КП-XXXXX");

  const afterAward = await prisma.award.findUniqueOrThrow({ where: { id: award.id } });
  assert.equal(afterAward.stock, 2, "остаток уменьшен на 1");

  await s.close();
});

test("магазин: при нехватке курпоинтов кнопки обмена нет, показано «не хватает»", async () => {
  await prisma.user.update({ where: { id: seededStudent.id }, data: { balance: 50 } });
  const award = await makeAward({ price: 500, stock: 1, titlePrefix: "E2E дорогая" });

  const s = await loginAs(browser, "student");
  await visit(s.page, "/marketplace");

  await s.page.waitForSelector(`input[name="awardId"][value="${award.id}"]`, { timeout: 20_000 }).catch(() => null);
  const state = await s.page.evaluate((awardId) => {
    const form = [...document.querySelectorAll("form")].find((f) => f.querySelector(`input[name="awardId"][value="${awardId}"]`));
    return { hasForm: Boolean(form), body: document.body.innerText };
  }, award.id);

  assert.equal(state.hasForm, false, "обмен недоступен при недостатке КП");
  assert.match(state.body, /не хватает\s*450/, "показано, сколько не хватает");

  const fresh = await prisma.user.findUniqueOrThrow({ where: { id: seededStudent.id } });
  assert.equal(fresh.balance, 50, "баланс не изменился");

  await s.close();
});

test("кросс-роль: ученик и куратор не попадают в админские разделы", async () => {
  const student = await loginAs(browser, "student");
  assert.ok((await visit(student.page, "/admin/users")).startsWith("/dashboard"));
  assert.ok((await visit(student.page, "/tasks/new")).startsWith("/dashboard"));
  await student.close();

  const curator = await loginAs(browser, "curator");
  assert.ok((await visit(curator.page, "/admin/users")).startsWith("/dashboard"));
  assert.ok((await visit(curator.page, "/admin/staff")).startsWith("/dashboard"));
  assert.equal(await visit(curator.page, "/admin/redemptions"), "/admin/redemptions");
  await curator.close();

  const admin = await loginAs(browser, "admin");
  assert.equal(await visit(admin.page, "/admin/users"), "/admin/users");
  assert.equal(await visit(admin.page, "/admin/levels"), "/admin/levels");
  await admin.close();
});

test("таблица активности у сотрудника: строки ведут на страницу разбора", async () => {
  const task = await makeTask({ points: 80 });
  const application = await prisma.taskApplication.create({
    data: { taskId: task.id, studentId: seededStudent.id, status: "SUBMITTED", proofUrl: "/uploads/demo.png" },
  });

  const c = await loginAs(browser, "curator");
  await visit(c.page, `/tasks/${task.id}`);
  const ui = await c.page.evaluate(() => ({
    link: [...document.querySelectorAll("a[href^='/applications/']")].length > 0,
    table: document.body.innerText.includes("Активность по заданию"),
    accrue: [...document.querySelectorAll("button")].some((b) => /Засчитать/i.test(b.innerText)),
  }));
  assert.equal(ui.table, true, "есть таблица активности по заданию");
  assert.equal(ui.link, true, "есть ссылка на страницу отклика");
  assert.equal(ui.accrue, false, "в карточке задания нет кнопки зачёта");

  await visit(c.page, `/applications/${application.id}`);
  assert.ok(await c.page.evaluate(() => [...document.querySelectorAll("button")].some((b) => /Засчитать/i.test(b.innerText))), "зачёт только на странице отклика");
  await c.close();
});

test("разбор откликов: сотрудник видит очередь, ученик туда не попадает", async () => {
  const admin = await loginAs(browser, "admin");
  assert.equal(await visit(admin.page, "/applications"), "/applications");
  const body = await text(admin.page);
  assert.ok(body.includes("Разбор откликов"), "заголовок страницы разбора");
  assert.ok(body.includes("Очередь"), "есть вкладки статусов");
  const detailLink = await admin.page.evaluate(() => {
    const link = [...document.querySelectorAll("a[href^='/applications/']")].find((a) => a.innerText.trim() === "Открыть");
    return link ? link.getAttribute("href") : null;
  });
  assert.ok(detailLink && detailLink !== "/applications", `ссылка на отклик: ${detailLink}`);
  assert.ok(await admin.page.evaluate(() => Boolean(document.querySelector('aside a[href="/applications"]'))), "пункт меню «Отклики»");
  await admin.close();

  const student = await loginAs(browser, "student");
  assert.ok((await visit(student.page, "/applications")).startsWith("/dashboard"), "ученика редиректит на кабинет");
  assert.equal(await student.page.evaluate(() => Boolean(document.querySelector('aside a[href="/applications"]'))), false);
  await student.close();
});

test("поддержка: сотрудник отправляет сообщение без перезагрузки страницы", async () => {
  const admin = await loginAs(browser, "admin");
  await visit(admin.page, "/support");
  await admin.page.waitForSelector('input[name="text"], textarea[name="text"]', { timeout: 20_000 });
  // ждём гидратацию формы: до неё клик отправляет нативный POST и страница перезагружается
  await new Promise((r) => setTimeout(r, 1500));

  await admin.page.evaluate(() => { window.__noReloadMarker = 42; });
  const field = await admin.page.$('input[name="text"], textarea[name="text"]');
  await field.type("E2E: проверка отправки без перезагрузки");
  await admin.page.evaluate(() => {
    const form = [...document.querySelectorAll("form")].find((f) => f.querySelector('input[name="text"], textarea[name="text"]'));
    form?.querySelector("button")?.click();
  });
  await new Promise((r) => setTimeout(r, 4000));

  const survived = await admin.page.evaluate(() => window.__noReloadMarker === 42);
  assert.equal(survived, true, "страница не перезагрузилась (маркер window сохранился)");
  assert.ok(admin.page.url().includes("/support"), "остались на странице поддержки");

  await admin.close();
});

test("уровни: админ настраивает фото персонажей по классам", async () => {
  const prismaClient = (await import("@prisma/client")).PrismaClient;
  const db = new prismaClient();

  const admin = await loginAs(browser, "admin");
  assert.equal(await visit(admin.page, "/admin/levels"), "/admin/levels");
  const page = await admin.page.evaluate(() => ({
    section: document.body.innerText.includes("Персонажи по классам"),
    levelSelect: Boolean(document.querySelector('select[name="levelId"]')),
    classFrom: Boolean(document.querySelector('input[name="classFrom"]')),
    classTo: Boolean(document.querySelector('input[name="classTo"]')),
    fileInput: Boolean(document.querySelector('input[type="file"]')),
    rows: [...document.querySelectorAll("section .card")].filter((c) => /классы \d+–\d+/.test(c.innerText)).length,
  }));
  assert.equal(page.section, true, "есть блок настройки персонажей");
  assert.equal(page.levelSelect && page.classFrom && page.classTo && page.fileInput, true, "есть форма: уровень, классы, фото");
  assert.ok(page.rows >= 3, `есть строки настроек: ${page.rows}`);

  const total = await db.levelCharacter.count();
  assert.ok(total >= 3, "в БД есть привязки фото к уровням");
  await db.$disconnect();
  await admin.close();

  const student = await loginAs(browser, "student");
  assert.ok((await visit(student.page, "/admin/levels")).startsWith("/dashboard"), "ученику настройки недоступны");
  await student.close();
});

test("выдача наград: очередь «купил, но не забрал» и подтверждение выдачи", async () => {
  const award = await makeAward({ price: 50, stock: 1, titlePrefix: "E2E выдача" });
  const redemption = await prisma.redemption.create({
    data: { userId: seededStudent.id, awardId: award.id, price: 50, code: `КП-E2E${suffix().toUpperCase().slice(0, 3)}`, status: "ISSUED" },
  });

  const admin = await loginAs(browser, "admin");
  assert.equal(await visit(admin.page, "/admin/redemptions"), "/admin/redemptions");

  const queue = await admin.page.evaluate((code) => {
    const row = [...document.querySelectorAll(".card")].find((c) => c.innerText.includes(code));
    return {
      tabs: [...document.querySelectorAll('a[href^="/admin/redemptions?tab="]')].map((a) => a.innerText.replace(/\n/g, " ")),
      row: row ? row.innerText.replace(/\n/g, " | ") : null,
      hasIssue: row ? [...row.querySelectorAll("button")].some((b) => b.innerText.trim() === "Выдать") : false,
    };
  }, redemption.code);

  assert.ok(queue.row, "покупка видна в очереди");
  assert.ok(queue.row.includes("Иванов Иван"), "в строке есть ученик");
  assert.ok(queue.row.includes("обмен"), "в строке есть дата обмена");
  assert.equal(queue.hasIssue, true, "есть кнопка «Выдать»");

  const clicked = await admin.page.evaluate((code) => {
    const row = [...document.querySelectorAll(".card")].find((c) => c.innerText.includes(code));
    const form = row?.querySelector("form");
    const button = form?.querySelector("button");
    if (!button) return false;
    button.click();
    return true;
  }, redemption.code);
  assert.equal(clicked, true);
  await new Promise((r) => setTimeout(r, 3500));

  const fresh = await prisma.redemption.findUniqueOrThrow({ where: { id: redemption.id } });
  assert.equal(fresh.status, "USED", "покупка закрыта выдачей");
  assert.ok(fresh.issuedById, "записан сотрудник, который выдал");

  await visit(admin.page, "/admin/redemptions?tab=issued");
  const issuedRow = await admin.page.evaluate((code) => {
    const row = [...document.querySelectorAll(".card > div")].find((d) => d.innerText.includes(code));
    return row ? row.innerText.replace(/\n/g, " | ") : null;
  }, redemption.code);
  assert.ok(issuedRow && issuedRow.includes("выдал"), "во вкладке «Выдано» видно, кто выдал");

  await prisma.redemption.delete({ where: { id: redemption.id } });
  await admin.close();
});

test("история выполнения: ученик видит карточки завершённых заданий", async () => {
  const student = await loginAs(browser, "student");
  assert.equal(await visit(student.page, "/my-history"), "/my-history");

  const ui = await student.page.evaluate(() => ({
    title: document.querySelector("h1")?.innerText,
    rows: document.querySelectorAll("a[href^='/tasks/']").length,
    stats: [...document.querySelectorAll(".card")].map((c) => c.innerText).slice(0, 4).join(" | "),
    hasPoints: /\+\d[\d\s]* КП/.test(document.body.innerText),
    hasTaskLink: [...document.querySelectorAll("a[href^='/tasks/']")].every((a) => /к задаче|→/.test(a.innerText)),
    tabs: [...document.querySelectorAll('a[href^="/my-history"]')].map((a) => a.innerText.replace(/\n/g, " ")),
  }));

  assert.equal(ui.title, "История выполнения");
  assert.ok(ui.rows > 0, `строк в истории: ${ui.rows}`);
  assert.ok(ui.stats.includes("Завершено заданий"), "есть сводка");
  assert.ok(ui.hasPoints, "видно начисленные КП");
  assert.equal(ui.hasTaskLink, true, "в каждой строке есть переход к заданию");
  assert.ok(ui.tabs.some((t) => t.startsWith("Завершено")), "есть вкладка «Завершено»");

  // вкладка «Завершено» фильтрует карточки
  await visit(student.page, "/my-history?tab=completed");
  const completedOnly = await student.page.evaluate(() => {
    const rows = [...document.querySelectorAll("a[href^='/tasks/']")];
    return { rows: rows.length, allWithPoints: rows.every((a) => /\+\d/.test(a.innerText)) };
  });
  assert.ok(completedOnly.rows > 0 && completedOnly.allWithPoints, "во вкладке только завершённые с начислением");
  await student.close();

  const curator = await loginAs(browser, "curator");
  assert.ok((await visit(curator.page, "/my-history")).startsWith("/applications"), "сотрудника уводим в разбор откликов");
  await curator.close();
});

test("отзыв отклика: модалка с предупреждением и окончательный отказ", async () => {
  const task = await makeTask({ points: 40 });
  const application = await prisma.taskApplication.create({
    data: { taskId: task.id, studentId: seededStudent.id, status: "PENDING", message: "Хочу помочь" },
  });

  const student = await loginAs(browser, "student");
  await visit(student.page, `/tasks/${task.id}`);

  // 1. клик по «Отозвать отклик» открывает диалог, а не сразу отзывает
  await student.page.evaluate(() => {
    [...document.querySelectorAll("button")].find((b) => /Отозвать отклик/.test(b.innerText))?.click();
  });
  await new Promise((r) => setTimeout(r, 600));
  const dialog = await student.page.evaluate(() => {
    const node = document.querySelector('[role="dialog"]');
    return node ? { text: node.innerText.replace(/\n+/g, " "), buttons: [...node.querySelectorAll("button")].map((b) => b.innerText.trim()) } : null;
  });
  assert.ok(dialog, "открылась модалка подтверждения");
  assert.ok(dialog.text.includes("не сможете"), "есть предупреждение о невозврате");
  assert.ok(dialog.buttons.includes("Оставить отклик"), "есть кнопка отмены");

  // 2. отмена ничего не меняет
  await student.page.evaluate(() => {
    [...document.querySelectorAll('[role="dialog"] button')].find((b) => /Оставить отклик/.test(b.innerText))?.click();
  });
  await new Promise((r) => setTimeout(r, 700));
  assert.equal((await prisma.taskApplication.findUnique({ where: { id: application.id } })).status, "PENDING", "после отмены статус прежний");

  // 3. подтверждение отзывает отклик
  await student.page.evaluate(() => {
    [...document.querySelectorAll("button")].find((b) => /Отозвать отклик/.test(b.innerText))?.click();
  });
  await new Promise((r) => setTimeout(r, 500));
  await student.page.evaluate(() => {
    [...document.querySelectorAll('[role="dialog"] button')].find((b) => /Да, отозвать/.test(b.innerText))?.click();
  });
  await new Promise((r) => setTimeout(r, 3500));
  assert.equal((await prisma.taskApplication.findUnique({ where: { id: application.id } })).status, "WITHDRAWN", "отклик отозван");

  // 4. вернуться к заданию нельзя: нет формы отклика и кнопки отзыва
  const after = await student.page.evaluate(() => ({
    respondForm: Boolean(document.querySelector('textarea[name="message"]')),
    withdrawButton: [...document.querySelectorAll("button")].some((b) => /Отозвать отклик/.test(b.innerText)),
  }));
  assert.equal(after.respondForm, false, "формы отклика нет");
  assert.equal(after.withdrawButton, false, "кнопки отзыва нет");

  await prisma.taskApplication.delete({ where: { id: application.id } });
  await student.close();
});

test("задание: сумма указывается в задании, а не в категории", async () => {
  const admin = await loginAs(browser, "admin");
  assert.equal(await visit(admin.page, "/tasks/new"), "/tasks/new");
  await new Promise((r) => setTimeout(r, 1500));

  const form = await admin.page.evaluate(() => ({
    points: Boolean(document.querySelector('input[name="points"]')),
    quantity: Boolean(document.querySelector('input[name="quantity"]')),
    labels: [...document.querySelectorAll("label")].map((l) => l.innerText.trim()),
  }));
  assert.equal(form.points, true, "есть поле КП за задание");
  assert.equal(form.quantity, false, "поля «объём» больше нет");
  assert.ok(
    form.labels.some((l) => l.includes("Сколько начислится за задание")),
    "поле подписано понятно",
  );

  const title = `E2E сумма ${suffix()}`;
  await admin.page.type('input[name="title"]', title);
  await admin.page.type('textarea[name="description"]', "Проверяем, что сумма задаётся в самом задании.");
  await admin.page.evaluate(() => {
    const field = document.querySelector('input[name="points"]');
    field.value = "";
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await admin.page.type('input[name="points"]', "175");
  await Promise.all([
    admin.page.waitForNavigation({ waitUntil: "networkidle2", timeout: 30_000 }).catch(() => null),
    admin.page.evaluate(() => {
      [...document.querySelectorAll("button")].find((b) => /Опубликовать|Создать/.test(b.innerText))?.click();
    }),
  ]);
  await new Promise((r) => setTimeout(r, 2500));

  const created = await prisma.task.findFirst({ where: { title }, select: { id: true, points: true, quantity: true } });
  assert.ok(created, "задание создалось");
  assert.equal(created.points, 175, "сохранена указанная сумма");
  assert.equal(created.quantity, 1, "объём больше не влияет на сумму");

  await prisma.task.delete({ where: { id: created.id } });
  await admin.close();
});

test("пользователи: карточка с начислением КП и привязками", async () => {
  const admin = await loginAs(browser, "admin");
  const before = (await prisma.user.findUniqueOrThrow({ where: { id: seededStudent.id } })).balance;

  // список: без инлайн-редактирования, строки ведут в карточку
  assert.equal(await visit(admin.page, "/admin/users"), "/admin/users");
  const list = await admin.page.evaluate(() => ({
    rows: document.querySelectorAll("a[href^='/admin/users/']").length,
    inlineRole: Boolean(document.querySelector("select[name='role']")),
  }));
  assert.ok(list.rows > 0, "есть пользователи");
  assert.equal(list.inlineRole, false, "в списке нет инлайн-селекта роли");

  // карточка
  assert.equal(await visit(admin.page, `/admin/users/${seededStudent.id}`), `/admin/users/${seededStudent.id}`);
  const card = await admin.page.evaluate(() => ({
    fields: [...document.querySelectorAll("input[name]")].map((i) => i.name),
    buttons: [...document.querySelectorAll("button")].map((b) => b.innerText.trim()),
  }));
  for (const field of ["fullName", "email", "externalId", "maxId", "amount", "comment"]) {
    assert.ok(card.fields.includes(field), `есть поле ${field}`);
  }
  const emailField = await admin.page.evaluate(() => {
    const el = document.querySelector('input[name="email"]');
    return el ? { readOnly: el.readOnly, disabled: el.disabled } : null;
  });
  assert.deepEqual(emailField, { readOnly: false, disabled: false }, "e-mail можно менять");
  assert.ok(card.buttons.some((b) => /Применить/.test(b)), "есть кнопка начисления");

  // начисление
  await new Promise((r) => setTimeout(r, 1500));
  await admin.page.type('input[name="amount"]', "50");
  await admin.page.type('input[name="comment"]', "E2E начисление из карточки");
  await Promise.all([
    admin.page.waitForNavigation({ waitUntil: "networkidle2", timeout: 30_000 }).catch(() => null),
    admin.page.evaluate(() => [...document.querySelectorAll("button")].find((b) => /Применить/.test(b.innerText))?.click()),
  ]);
  await new Promise((r) => setTimeout(r, 2500));

  const after = (await prisma.user.findUniqueOrThrow({ where: { id: seededStudent.id } })).balance;
  assert.equal(after - before, 50, "баланс вырос на указанную сумму");

  // откат
  await prisma.user.update({ where: { id: seededStudent.id }, data: { balance: before, totalEarned: { decrement: 50 } } });
  await prisma.transaction.deleteMany({ where: { userId: seededStudent.id, comment: "E2E начисление из карточки" } });
  await admin.close();
});

test("чаты: открываются на последнем сообщении", async () => {
  const db = new PrismaClient();
  const curator = await db.user.findFirstOrThrow({ where: { email: "curator@sch1298.ru" } });
  const thread = await db.supportThread.findFirst({ where: { userId: seededStudent.id } })
    ?? (await db.supportThread.create({ data: { userId: seededStudent.id } }));
  const seeded = [];
  for (let i = 1; i <= 12; i += 1) {
    seeded.push(await db.supportMessage.create({
      data: { threadId: thread.id, authorId: i % 2 ? seededStudent.id : curator.id, text: `E2E прокрутка №${i}`, fromStaff: i % 2 === 0 },
    }));
  }

  const student = await loginAs(browser, "student");
  await visit(student.page, "/support");
  await new Promise((r) => setTimeout(r, 1800));
  const chat = await student.page.evaluate(() => {
    const box = document.querySelector(".scroll-slim");
    if (!box) return null;
    return {
      atBottom: Math.abs(box.scrollHeight - box.scrollTop - box.clientHeight) < 8,
      lastVisible: box.innerText.includes("E2E прокрутка №12"),
    };
  });
  assert.ok(chat, "чат найден");
  assert.equal(chat.atBottom, true, "скролл внизу");
  assert.equal(chat.lastVisible, true, "видно последнее сообщение");

  await db.supportMessage.deleteMany({ where: { id: { in: seeded.map((m) => m.id) } } });
  await db.$disconnect();
  await student.close();
});

test("ошибки: 404 отрисована, /api/proofs без сессии — 401", async () => {
  const response = await fetch(`${BASE}/api/proofs/test.png`, { redirect: "manual" });
  assert.equal(response.status, 401, "подтверждения закрыты от анонимов");

  const anonymous = await browser.createBrowserContext();
  const page = await anonymous.newPage();
  await page.goto(`${BASE}/no-such-page`, { waitUntil: "networkidle2" });
  assert.ok((await text(page)).length > 20, "404-страница не пустая");
  await anonymous.close();
});
