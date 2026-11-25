import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const u = await prisma.user.findUnique({ where: { email: "student@sch1298.ru" }, select: { id: true } });
const apps = await prisma.taskApplication.findMany({ where: { studentId: u.id }, select: { id: true, status: true, proofUrl: true, task: { select: { title: true, photoPolicy: true } } } });
console.log(JSON.stringify(apps, null, 1));
await prisma.$disconnect();