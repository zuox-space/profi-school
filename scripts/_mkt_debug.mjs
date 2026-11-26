import { launch, loginAs, visit } from "../tests/e2e/helpers.mjs";
const b = await launch();
const s = await loginAs(b, "student");
await visit(s.page, "/marketplace");
const info = await s.page.evaluate(() => {
  const buttons = [...document.querySelectorAll("button")].map((b) => b.innerText.trim()).filter(Boolean);
  return { exchangeCount: buttons.filter((t) => /Обменять/i.test(t)).length, buttons: buttons.slice(0, 12), bodyStart: document.body.innerText.slice(0, 300) };
});
console.log(JSON.stringify(info, null, 1));
await s.close();
await b.close();