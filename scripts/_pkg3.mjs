import fs from "node:fs";
const p = "package.json";
const pkg = JSON.parse(fs.readFileSync(p, "utf8"));
pkg.scripts["test:ui"] = "node --test --test-concurrency=1 tests/e2e/flows.test.mjs tests/e2e/a11y.test.mjs";
fs.writeFileSync(p, JSON.stringify(pkg, null, 2) + "\n");
console.log(pkg.scripts["test:ui"]);