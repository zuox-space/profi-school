import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const items = [
  {
    title: "Кружка «Движение первых»",
    description: "Белая керамическая кружка с логотипом движения. 350 мл, можно в посудомоечную машину.",
    price: 300,
    stock: 12,
    partner: "Движение первых",
    emoji: "☕",
    imageUrl: "/uploads/mug.jpg",
  },
  {
    title: "Брелок «Движение первых»",
    description: "Металлический брелок со стрелой движения и фигуркой крокодила. Отличный подарок другу.",
    price: 200,
    stock: 20,
    partner: "Движение первых",
    emoji: "🔑",
    imageUrl: "/uploads/key.jpg",
  },
  {
    title: "Блокнот «Движение первых»",
    description: "Блокнот на пружине, 80 листов в клетку, твердая обложка. Для планов и добрых дел.",
    price: 250,
    stock: 15,
    partner: "Движение первых",
    emoji: "📒",
    imageUrl: "/uploads/book.jpg",
  },
];
for (const it of items) {
  const existing = await prisma.award.findFirst({ where: { title: it.title } });
  if (existing) {
    await prisma.award.update({ where: { id: existing.id }, data: { ...it, isActive: true, archivedAt: null } });
  } else {
    await prisma.award.create({ data: it });
  }
}
console.log(JSON.stringify(await prisma.award.findMany({ select: { title: true, price: true, imageUrl: true } })));
await prisma.$disconnect();