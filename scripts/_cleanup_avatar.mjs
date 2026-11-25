import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
await prisma.user.updateMany({ data: { avatarUrl: null } });
console.log(JSON.stringify(await prisma.user.count({ where: { avatarUrl: { not: null } } })));
await prisma.$disconnect();