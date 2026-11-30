/**
 * Добавляет демонстрационные задания в базу. Идемпотентно: задания ищутся по названию
 * и повторно не создаются.
 *
 * Локально:  node --import tsx scripts/seed-demo-tasks.mjs
 * Прод:      используется сгенерированный SQL из scripts/demo-tasks-sql.mjs
 */
import { PrismaClient } from "@prisma/client";
import { DEMO_TASKS } from "../prisma/demo-tasks.ts";

const prisma = new PrismaClient();

const DAY = 24 * 60 * 60 * 1000;
const startOfToday = () => {
  const now = new Date();
  now.setHours(9, 0, 0, 0);
  return now;
};

const admin = await prisma.user.findFirst({
  where: { role: "ADMIN", status: "ACTIVE" },
  orderBy: { createdAt: "asc" },
  select: { id: true, email: true },
});
if (!admin) {
  console.error("Нет активного администратора — сначала создайте админа.");
  process.exit(1);
}

const categories = await prisma.category.findMany({ select: { id: true, code: true } });
const categoryByCode = new Map(categories.map((c) => [c.code, c.id]));

let created = 0;
let skipped = 0;

for (const task of DEMO_TASKS) {
  const exists = await prisma.task.findFirst({ where: { title: task.title }, select: { id: true } });
  if (exists) {
    skipped += 1;
    continue;
  }

  const eventDate = new Date(startOfToday().getTime() + task.inDays * DAY);

  await prisma.task.create({
    data: {
      id: task.id,
      title: task.title,
      description: task.description,
      categoryId: categoryByCode.get(task.categoryCode) ?? null,
      points: task.points,
      slots: task.slots,
      eventDate,
      location: task.location,
      status: task.status,
      hot: task.hot,
      photoPolicy: task.photoPolicy,
      needsApproval: task.needsApproval,
      minTotalEarned: task.minTotalEarned,
      audienceParallels: task.audienceParallels,
      links: task.links ?? undefined,
      createdById: admin.id,
    },
  });
  created += 1;
}

console.log(`создано: ${created}, уже было: ${skipped}, всего в базе: ${await prisma.task.count()}`);
await prisma.$disconnect();
