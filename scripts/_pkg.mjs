import fs from "node:fs";
const p = "package.json";
const pkg = JSON.parse(fs.readFileSync(p, "utf8"));
pkg.scripts = {
  ...pkg.scripts,
  "db:constraints": "prisma db execute --file prisma/constraints.sql --schema prisma/schema.prisma",
  "test:unit": "node --import tsx --test tests/unit/rate-limit.test.ts tests/unit/levels.test.ts",
  "test:integration": "node --import tsx --test tests/integration/money.test.ts",
  "test": "pnpm test:unit && pnpm test:integration",
  "typecheck": "tsc --noEmit",
};
fs.writeFileSync(p, JSON.stringify(pkg, null, 2) + "\n");
console.log(Object.keys(pkg.scripts).join(", "));