import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { launch, loginAs, visit } from "../tests/e2e/helpers.mjs";
const require = createRequire(import.meta.url);
const axeSource = await readFile(require.resolve("axe-core/axe.min.js"), "utf8");
const b = await launch();
const s = await loginAs(b, "admin");
await visit(s.page, "/admin/users");
await s.page.evaluate(axeSource);
const v = await s.page.evaluate(async () => {
  const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] } });
  return r.violations.filter((x) => x.impact !== "minor").map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.slice(0, 2).map((n) => ({ target: n.target.join(" "), html: n.html.slice(0, 160) })) }));
});
console.log(JSON.stringify(v, null, 1));
await s.close();
await b.close();