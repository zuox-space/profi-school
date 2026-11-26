import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { BASE, launch, loginAs, visit } from "./helpers.mjs";

const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core/axe.min.js");

let browser;
let axeSource;

before(async () => {
  axeSource = await readFile(axePath, "utf8");
  browser = await launch();
});

after(async () => {
  await browser?.close();
});

async function audit(page) {
  await page.evaluate(axeSource);
  return page.evaluate(async () => {
    // @ts-ignore — axe приходит из инжектированного скрипта
    const result = await window.axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] },
    });
    return result.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.length,
      target: v.nodes[0]?.target?.join(" ").slice(0, 80) ?? "",
    }));
  });
}

const SCREENS = [
  { role: "student", path: "/dashboard", name: "кабинет ученика" },
  { role: "student", path: "/tasks", name: "список заданий" },
  { role: "student", path: "/marketplace", name: "маркетплейс" },
  { role: "student", path: "/profile", name: "профиль" },
  { role: "curator", path: "/dashboard", name: "кабинет куратора" },
  { role: "student", path: "/my-history", name: "история выполнения" },
  { role: "curator", path: "/applications", name: "разбор откликов" },
  { role: "admin", path: "/admin/users", name: "пользователи (админ)" },
];

for (const screen of SCREENS) {
  test(`a11y: ${screen.name} (${screen.path}) — нет critical-нарушений`, async () => {
    const session = await loginAs(browser, screen.role);
    await visit(session.page, screen.path);
    const violations = await audit(session.page);

    const critical = violations.filter((v) => v.impact === "critical");
    assert.deepEqual(
      critical,
      [],
      `critical-нарушения на ${screen.path}: ${JSON.stringify(critical)}`,
    );

    const serious = violations.filter((v) => v.impact === "serious");
    if (serious.length > 0) {
      console.log(`  ⚠️ ${screen.path}: serious — ${serious.map((v) => v.id).join(", ")}`);
    }

    await session.close();
  });
}

test("a11y: страница входа — нет critical-нарушений", async () => {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle2" });

  const violations = await audit(page);
  const critical = violations.filter((v) => v.impact === "critical");
  assert.deepEqual(critical, [], `critical на /login: ${JSON.stringify(critical)}`);

  await context.close();
});
