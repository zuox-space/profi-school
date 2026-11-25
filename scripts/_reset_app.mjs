import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
await prisma.taskApplication.updateMany({ where: { status: "SUBMITTED" }, data: { status: "APPROVED", proofUrl: null } });
console.log("reset ok");
await prisma.$disconnect();