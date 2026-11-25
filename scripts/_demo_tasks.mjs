import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const daysFromNow = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(10, 0, 0, 0);
  return d;
};

const categories = [
  { title: "Помощь школе", icon: "🏫", description: "Дела внутри школы: порядок, помощь staff, подготовка мероприятий." },
  { title: "Учёба", icon: "📚", description: "Помощь с уроками, наставничество, библиотека." },
  { title: "Экология", icon: "🌱", description: "Субботники, раздельный сбор, озеленение." },
  { title: "Творчество", icon: "🎨", description: "Оформление, стенгазеты, фото и видео." },
  { title: "Спорт", icon: "⚽", description: "Помощь на соревнованиях и спортивных праздниках." },
  { title: "Добрые дела", icon: "🤝", description: "Помощь младшим, ветеранам, приютам." },
];

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-zа-яё0-9]+/gi, "-")
    .replace(/^-|-$/g, "");

const tasks = [
  {
    title: "Помочь на школьном субботнике",
    category: "Помощь школе",
    points: 100,
    slots: 3,
    location: "Школьный двор",
    eventDate: daysFromNow(3),
    deadline: daysFromNow(1),
    hot: true,
    needsApproval: false,
    photoPolicy: "OPTIONAL",
    description:
      "Убрать листву у главного входа, помочь с инвентарём. Возьмите перчатки — остальное выдадут на месте.\nСбор у главного входа в 10:00.",
  },
  {
    title: "Провести экскурсию для первоклассников",
    category: "Добрые дела",
    points: 150,
    slots: 4,
    location: "Корпус начальной школы",
    eventDate: daysFromNow(5),
    deadline: daysFromNow(2),
    hot: true,
    needsApproval: true,
    photoPolicy: "REQUIRED",
    description:
      "Провести малышей по школе: показать столовую, спортзал, библиотеку и кабинет музыки. Рассказать, где что находится, и ответить на вопросы.\nНужны спокойствие и умение ладить с детьми.",
    links: [{ title: "Маршрут экскурсии", url: "https://disk.yandex.ru/d/kurpoints-marshrut" }],
  },
  {
    title: "Помочь с оформлением стенда «Наши победы»",
    category: "Творчество",
    points: 120,
    slots: 2,
    location: "Холл 2 этажа",
    eventDate: daysFromNow(6),
    deadline: daysFromNow(3),
    needsApproval: false,
    photoPolicy: "OPTIONAL",
    description:
      "Разложить грамоты и фото по секциям, подписать даты и фамилии, аккуратно приклеить. Материалы и макет уже готовы — нужны аккуратные руки.",
  },
  {
    title: "Наставник по математике для 5–6 классов",
    category: "Учёба",
    points: 200,
    slots: 3,
    location: "Библиотека",
    eventDate: daysFromNow(7),
    deadline: daysFromNow(4),
    needsApproval: true,
    photoPolicy: "NONE",
    description:
      "Раз в неделю помогать пяти- и шестиклассникам с домашними заданиями по математике: разобрать тему, проверить примеры, объяснить непонятное.\nПонадобится терпение и уверенные знания программы.",
  },
  {
    title: "Помочь на школьном турнире по волейболу",
    category: "Спорт",
    points: 130,
    slots: 5,
    location: "Спортзал",
    eventDate: daysFromNow(9),
    deadline: daysFromNow(5),
    hot: true,
    needsApproval: false,
    photoPolicy: "OPTIONAL",
    description:
      "Следить за счётом, подавать мячи, помогать с расстановкой сетки и воды для команд. Форма — спортивная, обувь сменная.",
  },
  {
    title: "Раздельный сбор: собрать и сдать макулатуру",
    category: "Экология",
    points: 180,
    slots: 6,
    location: "Пункт приёма, 1 этаж",
    eventDate: daysFromNow(11),
    deadline: daysFromNow(6),
    needsApproval: false,
    photoPolicy: "REQUIRED",
    minTotalEarned: 0,
    description:
      "Собрать бумагу по классам, взвесить и упаковать, отнести в пункт приёма. Приложите фотоотчёт — без него КП не начислят.",
  },
  {
    title: "Снять видео о школьной столовой",
    category: "Творчество",
    points: 220,
    slots: 2,
    location: "Столовая",
    eventDate: daysFromNow(13),
    deadline: daysFromNow(7),
    needsApproval: true,
    photoPolicy: "OPTIONAL",
    description:
      "Снять короткий ролик (30–60 секунд) о том, как проходит обед: меню, очередь, чистые столы. Смонтировать и прислать ссылку.\nСъёмка только с разрешения администрации.",
    links: [
      { title: "Референс", url: "https://vk.com/video-123456_456239017" },
      { title: "Календарь съёмки", url: "https://disk.yandex.ru/d/kurpoints-shooting" },
    ],
  },
  {
    title: "Помочь бабушкам и дедушкам с телефонами",
    category: "Добрые дела",
    points: 160,
    slots: 4,
    location: "Совет ветеранов",
    eventDate: daysFromNow(15),
    deadline: daysFromNow(8),
    needsApproval: true,
    photoPolicy: "NONE",
    description:
      "Показать старшим, как настроить мессенджер, увеличить шрифт, отправить фото. Терпеливо и по-доброму — это ценнее любого объяснения.",
  },
  {
    title: "Стать ведущим на школьной линейке",
    category: "Помощь школе",
    points: 250,
    slots: 2,
    location: "Актовый зал",
    eventDate: daysFromNow(17),
    deadline: daysFromNow(10),
    hot: true,
    needsApproval: true,
    photoPolicy: "OPTIONAL",
    minTotalEarned: 1000,
    description:
      "Провести линейку: объявить классы, зачитать расписание и итоги недели. Нужен выразительный голос и уверенность перед залом.\nРепетиция — за день до мероприятия.",
  },
  {
    title: "Разобрать книги в библиотеке",
    category: "Учёба",
    points: 90,
    slots: 3,
    location: "Библиотека",
    eventDate: daysFromNow(19),
    deadline: daysFromNow(12),
    needsApproval: false,
    photoPolicy: "NONE",
    description:
      "Разложить книги по разделам, подклеить обложки, расставить по алфавиту. Тихая и спокойная работа, зато библиотека скажет спасибо.",
  },
];

const admin = await prisma.user.findFirst({ where: { role: { in: ["ADMIN", "CURATOR"] } }, orderBy: { createdAt: "asc" } });
if (!admin) throw new Error("Сначала создайте администратора (pnpm seed:minimal)");

for (const c of categories) {
  const exists = await prisma.category.findFirst({ where: { title: c.title } });
  const payload = { title: c.title, icon: c.icon, description: c.description, unitLabel: "задание", pointsPerUnit: 100 };
  if (exists) await prisma.category.update({ where: { id: exists.id }, data: { icon: c.icon, description: c.description } });
  else await prisma.category.create({ data: { ...payload, code: slug(c.title) } });
}

const byTitle = new Map((await prisma.category.findMany()).map((c) => [c.title, c.id]));
let created = 0;
let updated = 0;

for (const t of tasks) {
  const data = {
    title: t.title,
    description: t.description,
    points: t.points,
    slots: t.slots,
    location: t.location,
    eventDate: t.eventDate,
    deadline: t.deadline,
    hot: Boolean(t.hot),
    needsApproval: t.needsApproval ?? true,
    photoPolicy: t.photoPolicy ?? "OPTIONAL",
    minTotalEarned: t.minTotalEarned ?? 0,
    audienceParallels: t.audienceParallels ?? [],
    links: t.links ?? [],
    status: "OPEN",
    categoryId: byTitle.get(t.category),
    createdById: admin.id,
  };
  const exists = await prisma.task.findFirst({ where: { title: t.title } });
  if (exists) {
    await prisma.task.update({ where: { id: exists.id }, data });
    updated += 1;
  } else {
    await prisma.task.create({ data });
    created += 1;
  }
}

const total = await prisma.task.count();
const cats = await prisma.category.count();
console.log(JSON.stringify({ created, updated, totalTasks: total, categories: cats }));
await prisma.$disconnect();
