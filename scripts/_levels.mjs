import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const levels = [
  { name: "Новичок", icon: "🌱", min: 0 },
  { name: "Помощник", icon: "🤝", min: 1000 },
  { name: "Организатор", icon: "🚀", min: 3000 },
  { name: "Амбассадор", icon: "🏅", min: 9000 },
];
const rows = await prisma.level.findMany({ orderBy: { minTotalEarned: "asc" } });
for (let i = 0; i < levels.length; i++) {
  if (rows[i]) {
    await prisma.level.update({ where: { id: rows[i].id }, data: { name: levels[i].name, icon: levels[i].icon, minTotalEarned: levels[i].min } });
  } else {
    await prisma.level.create({ data: { name: levels[i].name, icon: levels[i].icon, minTotalEarned: levels[i].min } });
  }
}
if (rows.length > levels.length) {
  for (const extra of rows.slice(levels.length)) {
    await prisma.level.delete({ where: { id: extra.id } });
  }
}
console.log(JSON.stringify(await prisma.level.findMany({ orderBy: { minTotalEarned: "asc" }, select: { name: true, minTotalEarned: true } })));
await prisma.$disconnect();