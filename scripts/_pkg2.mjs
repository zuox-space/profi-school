import fs from "node:fs";
const p = "package.json";
const pkg = JSON.parse(fs.readFileSync(p, "utf8"));
pkg.scripts = {
  ...pkg.scripts,
  "test:flows": "node --test tests/e2e/flows.test.mjs",
  "test:a11y": "node --test tests/e2e/a11y.test.mjs",
  "test:ui": "node --test tests/e2e/flows.test.mjs tests/e2e/a11y.test.mjs",
  "test:all": "pnpm typecheck && pnpm test && pnpm test:ui",
};
fs.writeFileSync(p, JSON.stringify(pkg, null, 2) + "\n");
console.log("scripts:", Object.keys(pkg.scripts).filter((k) => k.startsWith("test")).join(", "));