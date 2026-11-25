import { PrismaClient } from "@prisma/client";
const p = new PrismaClient();
const counts = {
  users: await p.user.count(),
  students: await p.user.count({ where: { role: "STUDENT" } }),
  curators: await p.user.count({ where: { role: "CURATOR" } }),
  admins: await p.user.count({ where: { role: "ADMIN" } }),
  pendingUsers: await p.user.count({ where: { status: "PENDING" } }),
  tasks: await p.task.count(),
  applications: await p.taskApplication.count(),
  transactions: await p.transaction.count(),
  awards: await p.award.count(),
  redemptions: await p.redemption.count(),
  taskMessages: await p.taskMessage.count(),
  supportMessages: await p.supportMessage.count(),
  levels: await p.level.count(),
  categories: await p.category.count(),
  auditLogs: await p.auditLog.count(),
  negativeBalance: await p.user.count({ where: { balance: { lt: 0 } } }),
};
console.log(JSON.stringify(counts));
await p.$disconnect();