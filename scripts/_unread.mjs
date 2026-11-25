import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const u = await prisma.user.findUnique({ where: { email: "student@sch1298.ru" }, select: { id: true, fullName: true } });
const unread = await prisma.notification.count({ where: { userId: u.id, readAt: null } });
const total = await prisma.notification.count({ where: { userId: u.id } });
if (unread === 0) {
  await prisma.notification.create({ data: { userId: u.id, type: "SYSTEM", title: "Проверка уведомлений", body: "Тестовое непрочитанное уведомление", link: "/notifications" } });
}
console.log(JSON.stringify({ total, unreadBefore: unread }));
await prisma.$disconnect();