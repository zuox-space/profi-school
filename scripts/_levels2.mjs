import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const levels = [
  { name: "Новичок", icon: "🌱", min: 0 },
  { name: "Помощник", icon: "🤝", min: 1000 },
  { name: "Организатор", icon: "🚀", min: 3000 },
  { name: "Амбассадор", icon: "🏅", min: 9000 },
  { name: "Легенда школы", icon: "👑", min: 27000 },
];
const rows = await prisma.level.findMany({ orderBy: { minTotalEarned: "asc" } });
for (let i = 0; i < levels.length; i++) {
  const data = { name: levels[i].name, icon: levels[i].icon, minTotalEarned: levels[i].min };
  if (rows[i]) await prisma.level.update({ where: { id: rows[i].id }, data });
  else await prisma.level.create({ data });
}
const users = await prisma.user.findMany({ where: { role: "STUDENT" }, select: { id: true, totalEarned: true } });
for (const u of users) {
  let name = levels[0].name;
  for (const l of levels) if (u.totalEarned >= l.min) name = l.name;
  await prisma.user.update({ where: { id: u.id }, data: { level: name } });
}
console.log(JSON.stringify(await prisma.level.findMany({ orderBy: { minTotalEarned: "asc" }, select: { name: true, minTotalEarned: true } })));
await prisma.$disconnect();