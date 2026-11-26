import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const hash = (p: string) => bcrypt.hash(p, 10);

/**
 * Минимальные демо-данные для деплоя: 1 категория, 1 задание, 1 награда,
 * 1 тестовый ученик с данными, куратор, поддержка и уведомления.
 */
async function main() {
  await prisma.taskMessage.deleteMany();
  await prisma.taskApplication.deleteMany();
  await prisma.task.deleteMany();
  await prisma.category.deleteMany();
  await prisma.redemption.deleteMany();
  await prisma.award.deleteMany();
  await prisma.supportMessage.deleteMany();
  await prisma.supportThread.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.classChange.deleteMany();
  await prisma.user.deleteMany();
  await prisma.level.deleteMany();

  await prisma.level.createMany({
    data: [
      { name: "Новичок", icon: "🌱", minTotalEarned: 0 },
      { name: "Помощник", icon: "🤝", minTotalEarned: 1000 },
      { name: "Организатор", icon: "🚀", minTotalEarned: 3000 },
      { name: "Амбассадор", icon: "🏅", minTotalEarned: 9000 },
      { name: "Легенда школы", icon: "👑", minTotalEarned: 27000 },
    ],
  });

  const admin = await prisma.user.create({
    data: {
      email: "admin@sch1298.ru",
      fullName: "Смирнова Ольга Викторовна",
      role: "ADMIN",
      status: "ACTIVE",
      passwordHash: await hash("admin"),
      externalId: "SCH-1298-STAFF-1",
    },
  });

  const curator = await prisma.user.create({
    data: {
      email: "curator@sch1298.ru",
      fullName: "Кузнецов Андрей Петрович",
      role: "CURATOR",
      status: "ACTIVE",
      passwordHash: await hash("curator123"),
      externalId: "SCH-1298-STAFF-2",
    },
  });

  const student = await prisma.user.create({
    data: {
      email: "student@sch1298.ru",
      fullName: "Иванов Иван",
      nickname: "Ваня",
      className: "10А",
      role: "STUDENT",
      status: "ACTIVE",
      passwordHash: await hash("student123"),
      balance: 450,
      totalEarned: 450,
      level: "Новичок",
      externalId: "SCH-1298-0001",
    },
  });

  const category = await prisma.category.create({
    data: { title: "Помощь школе", code: "school-help", unitLabel: "задание", pointsPerUnit: 50, icon: "🏫" },
  });

  await prisma.transaction.create({
    data: {
      userId: student.id,
      type: "BONUS",
      amount: 450,
      balanceAfter: 450,
      comment: "Стартовый баланс тестового ученика",
      createdById: admin.id,
    },
  });

  const task = await prisma.task.create({
    data: {
      title: "Помочь на школьном субботнике",
      description:
        "Убрать листву у главного входа, помочь с инвентарём. Возьмите перчатки — остальное выдадут на месте.\n" +
        "Сбор у главного входа в 10:00.",
      categoryId: category.id,
      points: 100,
      quantity: 2,
      unit: "задание",
      slots: 3,
      location: "Школьный двор",
      eventDate: new Date(Date.now() + 5 * 24 * 3600 * 1000),
      deadline: new Date(Date.now() + 3 * 24 * 3600 * 1000),
      status: "OPEN",
      needsApproval: false,
      photoPolicy: "OPTIONAL",
      hot: true,
      links: [{ title: "Где собираемся", url: "https://yandex.ru/maps/213/moscow/" }],
      createdById: admin.id,
    },
  });

  const award = await prisma.award.create({
    data: {
      title: "Блокнот и ручки школы",
      description: "Набор фирменной канцелярии",
      price: 250,
      stock: 10,
      partner: "Школа № 1298",
      emoji: "✏️",
      imageUrl: "/uploads/notebook.png",
    },
  });

  await prisma.redemption.create({
    data: { userId: student.id, awardId: award.id, price: award.price, code: "KP-DEMO01", status: "ISSUED" },
  });

  await prisma.notification.createMany({
    data: [
      {
        userId: student.id,
        type: "TASK_ASSIGNED",
        title: "Вас назначили на задание",
        body: task.title,
        link: `/tasks/${task.id}`,
      },
      {
        userId: student.id,
        type: "SUPPORT",
        title: "Ответ поддержки",
        body: "Здравствуйте! Код награды показывайте куратору — он отметит выдачу.",
        link: "/support",
      },
    ],
  });

  const thread = await prisma.supportThread.create({ data: { userId: student.id } });
  await prisma.supportMessage.createMany({
    data: [
      { threadId: thread.id, authorId: student.id, text: "Здравствуйте! Как получить награду из маркетплейса?", fromStaff: false },
      { threadId: thread.id, authorId: curator.id, text: "Привет! Покажи код куратору — и мы сразу выдадим награду.", fromStaff: true },
    ],
  });

  console.log("✓ минимальные данные готовы", {
    admin: admin.email,
    curator: curator.email,
    student: student.email,
    task: task.title,
    award: award.title,
    category: category.title,
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
// --- персонажи уровней: фото по классам (тигр 1–3, черепаха 4–6, крокодил 7–11) ---
const seededLevels = await prisma.level.findMany({ orderBy: { minTotalEarned: "asc" } });
const defaultKinds = [
  { from: 1, to: 3, kind: "tiger" },
  { from: 4, to: 6, kind: "turtle" },
  { from: 7, to: 11, kind: "croc" },
];
for (const [index, level] of seededLevels.entries()) {
  if (index > 3) continue; // «Легенда школы» — корона
  const slot = index < 1 ? 1 : index;
  for (const kind of defaultKinds) {
    const exists = await prisma.levelCharacter.findFirst({
      where: { levelId: level.id, classFrom: kind.from, classTo: kind.to },
    });
    if (!exists) {
      await prisma.levelCharacter.create({
        data: { levelId: level.id, classFrom: kind.from, classTo: kind.to, imageUrl: `/characters/${kind.kind}-${slot}.png` },
      });
    }
  }
}
