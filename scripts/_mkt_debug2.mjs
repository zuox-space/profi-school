import { PrismaClient } from "@prisma/client";
import { launch, loginAs, visit } from "../tests/e2e/helpers.mjs";
const prisma = new PrismaClient();
const u = await prisma.user.findUniqueOrThrow({ where: { email: "student@sch1298.ru" } });
await prisma.user.update({ where: { id: u.id }, data: { balance: 300 } });
const b = await launch();
const s = await loginAs(b, "student");
await visit(s.page, "/marketplace");
const info = await s.page.evaluate(() => ({
  balanceShown: document.body.innerText.slice(0, 60),
  forms: document.querySelectorAll("form").length,
  buttons: [...document.querySelectorAll("button")].map((x) => x.innerText.trim()).slice(0, 12),
  bodyMid: document.body.innerText.slice(300, 700),
}));
console.log(JSON.stringify(info, null, 1));
await s.close();
await b.close();
await prisma.$disconnect();