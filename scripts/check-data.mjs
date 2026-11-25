// Проверка целостности данных: журнал транзакций должен воспроизводить баланс.
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const LEVELS = [
  { name: "Новичок", min: 0 },
  { name: "Помощник", min: 100 },
  { name: "Организатор", min: 300 },
  { name: "Амбассадор", min: 600 },
];
const levelFor = (p) => {
  let l = LEVELS[0];
  for (const x of LEVELS) if (p >= x.min) l = x;
  return l.name;
};

const users = await prisma.user.findMany({ include: { transactions: true } });

let problems = 0;
let checked = 0;

for (const u of users) {
  if (u.role !== "STUDENT") continue;
  checked++;

  const tx = [...u.transactions].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  let running = 0;
  let chainBroken = false;
  for (const t of tx) {
    running += t.amount;
    if (running !== t.balanceAfter) {
      console.log(`✗ ${u.fullName}: на операции ${t.createdAt.toISOString()} ожидалось ${running}, записано ${t.balanceAfter}`);
      chainBroken = true;
      break;
    }
  }

  if (running !== u.balance) {
    console.log(`✗ ${u.fullName}: баланс ${u.balance} ≠ итог журнала ${running}`);
    problems++;
  }
  if (chainBroken) problems++;

  const earned = tx.filter((t) => t.amount > 0).reduce((a, t) => a + t.amount, 0);
  if (earned !== u.totalEarned) {
    console.log(`✗ ${u.fullName}: totalEarned ${u.totalEarned} ≠ начисления ${earned}`);
    problems++;
  }
  if (levelFor(u.totalEarned) !== u.level) {
    console.log(`✗ ${u.fullName}: уровень ${u.level} ≠ расчётный ${levelFor(u.totalEarned)}`);
    problems++;
  }
  if (u.balance < 0) {
    console.log(`✗ ${u.fullName}: отрицательный баланс`);
    problems++;
  }
}

const approvedDeeds = await prisma.deed.count({ where: { status: "APPROVED" } });
const deedsWithTx = await prisma.deed.count({ where: { status: "APPROVED", transactions: { some: {} } } });
const pendingWithReviewer = await prisma.deed.count({ where: { status: "PENDING", reviewedById: { not: null } } });
const rejectedWithoutNote = await prisma.deed.count({ where: { status: "REJECTED", reviewNote: null } });

if (approvedDeeds !== deedsWithTx) {
  console.log(`✗ подтверждённых дел ${approvedDeeds}, из них с начислением ${deedsWithTx}`);
  problems++;
}
if (pendingWithReviewer > 0) {
  console.log(`✗ дел на проверке с проверяющим: ${pendingWithReviewer}`);
  problems++;
}
if (rejectedWithoutNote > 0) {
  console.log(`✗ отклонённых без причины: ${rejectedWithoutNote}`);
  problems++;
}

const totals = {
  users: users.length,
  students: checked,
  approvedDeeds,
  pending: await prisma.deed.count({ where: { status: "PENDING" } }),
  transactions: await prisma.transaction.count(),
  redemptions: await prisma.redemption.count(),
  points: (await prisma.transaction.aggregate({ where: { amount: { gt: 0 } }, _sum: { amount: true } }))._sum.amount,
};

console.log("\nИтоги:", JSON.stringify(totals));
console.log(problems === 0 ? "ЦЕЛОСТНОСТЬ ДАННЫХ: OK" : `ПРОБЛЕМ: ${problems}`);
process.exit(problems === 0 ? 0 : 1);
