import { PrismaClient, type DeedStatus, type Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

/** Детерминированный генератор, чтобы демо-данные были одинаковыми при пересборке. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
const rand = rng(1298);
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;

const LEVELS = [
  { name: "Новичок", min: 0 },
  { name: "Помощник", min: 100 },
  { name: "Организатор", min: 300 },
  { name: "Амбассадор", min: 600 },
];
function levelFor(pts: number) {
  let l = LEVELS[0];
  for (const x of LEVELS) if (pts >= x.min) l = x;
  return l.name;
}

const daysAgo = (d: number) => new Date(Date.now() - d * 24 * 3600 * 1000);

const CATEGORIES = [
  { code: "event", title: "Помощь на мероприятии", unitLabel: "час", pointsPerUnit: 50, icon: "✨", description: "Организация школьных праздников, квестов, конференций" },
  { code: "excursion", title: "Экскурсии и музей", unitLabel: "мероприятие", pointsPerUnit: 40, icon: "🏛", description: "Помощь в проведении экскурсий и работе музея" },
  { code: "tutoring", title: "Наставничество", unitLabel: "занятие", pointsPerUnit: 30, icon: "📚", description: "Помощь младшим в учёбе, репетиторство" },
  { code: "eco", title: "Экоакция, раздельный сбор", unitLabel: "акция", pointsPerUnit: 40, icon: "🌿", description: "Субботники, сбор макулатуры и батареек" },
  { code: "media", title: "Медиацентр и школьный музей", unitLabel: "смена", pointsPerUnit: 35, icon: "🎬", description: "Съёмки, монтаж, ведение школьных соцсетей" },
  { code: "sport", title: "Спортивные соревнования", unitLabel: "час", pointsPerUnit: 45, icon: "⚽", description: "Помощь в судействе и организации турниров" },
  { code: "social", title: "Социальный проект", unitLabel: "акция", pointsPerUnit: 200, icon: "❤️", description: "Донорские акции, помощь приютам, благотворительность" },
  { code: "own", title: "Своё организованное дело", unitLabel: "задание", pointsPerUnit: 60, icon: "🚀", description: "Собственная инициатива, согласованная с куратором" },
];

const AWARDS = [
  { title: "Билет в музей «Огни Москвы»", price: 400, stock: 12, partner: "Музей «Огни Москвы»", emoji: "🎟", description: "Экскурсия для двоих в выходные", imageUrl: "/uploads/museum.png" },
  { title: "Шоппер школы № 1298", price: 650, stock: 8, partner: "Школа № 1298", emoji: "👜", description: "Хлопковый шоппер с гербом школы" },
  { title: "Место в первом ряду на линейке", price: 300, stock: 20, partner: "Школа № 1298", emoji: "🎬", description: "Почётное место на торжественной линейке", imageUrl: "/uploads/frontrow.png" },
  { title: "Мастер-класс по 3D-печати", price: 500, stock: 10, partner: "Кванториум Куркино", emoji: "🖨", description: "Два часа в лаборатории с наставником", imageUrl: "/uploads/3dprint.png" },
  { title: "Пицца-пати для класса", price: 350, stock: 5, partner: "Школа № 1298", emoji: "🍕", description: "Большая пицца на класс после уроков", imageUrl: "/uploads/pizza.png" },
  { title: "Сертификат в кино на двоих", price: 700, stock: 6, partner: "Кинотеатр «Синема Парк»", emoji: "🎫", description: "Действует 60 дней" },
  { title: "Футболка школы", price: 800, stock: 7, partner: "Школа № 1298", emoji: "👕", description: "Спортивная футболка с символикой 1298" },
  { title: "Экскурсия в технопарк", price: 900, stock: 4, partner: "Технопарк «Сколково»", emoji: "🚀", description: "Групповая поездка для самых активных" },
  { title: "Блокнот и ручки школы", price: 250, stock: 30, partner: "Школа № 1298", emoji: "✏️", description: "Набор фирменной канцелярии", imageUrl: "/uploads/notebook.png", previousPrice: 300 },
  { title: "Книга в библиотеку от вашего имени", price: 450, stock: 15, partner: "Библиотека школы", emoji: "📖", description: "Табличка с вашим именем на книге", imageUrl: "/uploads/book.png" },
];

const STUDENTS: [string, string][] = [
  ["Иванов Иван", "10А"], ["Петрова Мария", "10А"], ["Смирнов Артём", "10А"],
  ["Кузнецова София", "10А"], ["Соколов Максим", "10А"], ["Волкова Алиса", "10А"],
  ["Попов Даниил", "10Б"], ["Лебедева Полина", "10Б"], ["Козлов Егор", "10Б"],
  ["Новикова Варвара", "10Б"], ["Морозов Лев", "10Б"], ["Семёнова Анастасия", "10Б"],
  ["Егоров Михаил", "11А"], ["Павлова Виктория", "11А"], ["Степанов Кирилл", "11А"],
  ["Николаева Дарья", "11А"], ["Орлов Тимофей", "11А"], ["Андреева Ева", "11А"],
  ["Макаров Никита", "9А"], ["Зайцева Ксения", "9А"], ["Крылов Владислав", "9А"],
  ["Белова Милана", "9А"], ["Гусев Роман", "9Б"], ["Тихонова Арина", "9Б"],
  ["Комаров Илья", "9Б"], ["Фёдорова Елизавета", "9Б"], ["Щербаков Матвей", "8А"],
  ["Кириллова Полина", "8А"], ["Данилов Степан", "8А"], ["Ершова Анастасия", "8Б"],
];

const STAFF: { fullName: string; role: Role; position: string; email: string }[] = [
  { fullName: "Смирнова Ольга Викторовна", role: "ADMIN", position: "Администратор школьной системы", email: (process.env.ADMIN_LOGIN || "admin").toLowerCase() },
  { fullName: "Кузнецов Андрей Петрович", role: "CURATOR", position: "Куратор проекта «Воспитательная работа»", email: "kuznetsov@sch1298.ru" },
  { fullName: "Ильина Наталья Сергеевна", role: "CURATOR", position: "Куратор направления «Добровольчество»", email: "ilina@sch1298.ru" },
  { fullName: "Гаврилов Пётр Игоревич", role: "CURATOR", position: "Куратор медиацентра", email: "gavrilov@sch1298.ru" },
  { fullName: "Романова Елена Александровна", role: "CURATOR", position: "Куратор направления «История и краеведение»", email: "romanova@sch1298.ru" },
  { fullName: "Белов Сергей Николаевич", role: "CURATOR", position: "Куратор направления «Спорт и здоровье»", email: "belov@sch1298.ru" },
];

const DEED_TITLES: Record<string, string[]> = {
  event: ["Помощь на школьном квесте", "Организация новогоднего концерта", "Помощь на дне открытых дверей", "Ведущий школьной линейки", "Помощь на конференции «Инженеры будущего»"],
  excursion: ["Экскурсия в музей «Огни Москвы»", "Помощь в поездке в Третьяковку", "Проведение экскурсии для 5 классов", "Помощь в школьном музее"],
  tutoring: ["Помощь по математике, 6 класс", "Репетиторство по русскому языку", "Помощь младшим с проектами", "Разбор задач по информатике"],
  eco: ["Сбор макулатуры", "Субботник на школьной территории", "Сбор батареек и крышечек", "Посадка деревьев в Куркино"],
  media: ["Съёмка школьного концерта", "Монтаж видео для школьного канала", "Ведение соцсетей школы", "Фоторепортаж с турнира"],
  sport: ["Помощь в судействе турнира", "Организация весёлых стартов", "Помощь на школьной спартакиаде"],
  social: ["Донорская акция «День донора»", "Сбор корма для приюта", "Благотворительная ярмарка", "Письма пожилым людям"],
  own: ["Клуб «Настольные игры»", "Кружок робототехники для 5 классов", "Киноклуб по пятницам", "Школьный книжный обмен"],
};

const REVIEW_NOTES = [
  "Спасибо, всё подтверждено!",
  "Отличная работа, зачтено.",
  "Подтверждено по итогам мероприятия.",
  "Принято, спасибо за помощь.",
];
const REJECT_NOTES = [
  "Нет подтверждения от организатора мероприятия.",
  "Укажите точное время и место проведения.",
  "Дело не относится к добровольческой деятельности.",
  "Дубликат: такое дело уже было зачтено.",
];

async function main() {
  console.log("→ очистка");
  await prisma.auditLog.deleteMany();
  await prisma.redemption.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.taskMessage.deleteMany();
  await prisma.taskApplication.deleteMany();
  await prisma.task.deleteMany();
  await prisma.deed.deleteMany();
  await prisma.award.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();

  const [adminPass, staffPass, studentPass] = await Promise.all([
    bcrypt.hash(process.env.ADMIN_PASSWORD || "admin", 10),
    bcrypt.hash("school123", 10),
    bcrypt.hash("student123", 10),
  ]);

  await prisma.level.createMany({
    data: [
      { name: "Новичок", icon: "🌱", minTotalEarned: 0 },
      { name: "Помощник", icon: "🤝", minTotalEarned: 100 },
      { name: "Организатор", icon: "🚀", minTotalEarned: 300 },
      { name: "Амбассадор", icon: "🏅", minTotalEarned: 600 },
    ],
  });

  console.log("→ категории и награды");
  const categories = await Promise.all(
    CATEGORIES.map((c) => prisma.category.create({ data: c })),
  );
  await Promise.all(AWARDS.map((a) => prisma.award.create({ data: { ...a, isActive: true } })));
  const awards = await prisma.award.findMany();

  console.log("→ сотрудники");
  const staff = [];
  for (const s of STAFF) {
    staff.push(
      await prisma.user.create({
        data: {
          email: s.email,
          passwordHash: s.role === "ADMIN" ? adminPass : staffPass,
          fullName: s.fullName,
          role: s.role,
          status: "ACTIVE",
          position: s.position,
          approvedAt: daysAgo(90),
          externalId: `SCH-1298-STAFF-${STAFF.indexOf(s) + 1}`,
          maxId: s.role === "ADMIN" ? "100000000" : undefined,
        },
      }),
    );
  }
  const admin = staff[0];
  const verifiers = staff.filter((s) => s.role !== "STUDENT");

  console.log("→ ученики");
  const students: Awaited<ReturnType<typeof prisma.user.create>>[] = [];
  for (let i = 0; i < STUDENTS.length; i++) {
    const [fullName, className] = STUDENTS[i];
    students.push(
      await prisma.user.create({
        data: {
          email: `student${i + 1}@sch1298.ru`,
          passwordHash: studentPass,
          fullName,
          role: "STUDENT",
          status: "ACTIVE",
          className,
          nickname: `${fullName.split(" ")[1]} ${fullName[0].toUpperCase()}.`,
          approvedAt: daysAgo(80),
          approvedById: admin.id,
          externalId: `SCH-1298-${String(i + 1).padStart(4, "0")}`,
          maxId: i === 0 ? "100000001" : undefined,
        },
      }),
    );
  }

  console.log("→ заявки на регистрацию (для проверки администратором)");
  await prisma.user.createMany({
    data: [
      {
        email: "novikova@sch1298.ru",
        passwordHash: studentPass,
        fullName: "Новикова Анна",
        role: "STUDENT",
        status: "PENDING",
        className: "8В",
        nickname: "Анна Н.",
      },
      {
        email: "foreign@other-school.ru",
        passwordHash: studentPass,
        fullName: "Посторонний Пётр",
        role: "STUDENT",
        status: "PENDING",
        className: "9Г (другая школа)",
        nickname: "Пётр П.",
      },
      {
        email: "fedotov@sch1298.ru",
        passwordHash: staffPass,
        fullName: "Федотов Артём Сергеевич",
        role: "CURATOR",
        status: "PENDING",
        position: "Куратор направления «География»",
      },
      {
        email: "spam@mail.ru",
        passwordHash: studentPass,
        fullName: "Реклама Реклама",
        role: "STUDENT",
        status: "REJECTED",
        className: "—",
        rejectionNote: "Аккаунт не относится к школе № 1298",
      },
    ],
  });

  console.log("→ добрые дела");
  let seedCounter = 0;
  const events: {
    studentId: string;
    points: number;
    date: Date;
    status: DeedStatus;
    reviewerId?: string;
    note?: string;
    title: string;
    categoryId: string;
    quantity: number;
    unit: string;
  }[] = [];

  for (const student of students) {
    const deedCount = int(3, 7);
    for (let k = 0; k < deedCount; k++) {
      const cat = pick(categories);
      const titles = DEED_TITLES[cat.code];
      const quantity = cat.code === "event" || cat.code === "sport" ? int(1, 3) : cat.code === "social" ? 1 : int(1, 2);
      const status: DeedStatus = rand() < 0.72 ? "APPROVED" : rand() < 0.75 ? "PENDING" : "REJECTED";
      const date = daysAgo(int(1, 28) + seedCounter % 3);
      seedCounter++;
      const reviewer = status === "PENDING" ? undefined : pick(verifiers);
      events.push({
        studentId: student.id,
        points: Math.max(1, Math.round(cat.pointsPerUnit * quantity)),
        date,
        status,
        reviewerId: reviewer?.id,
        note: status === "APPROVED" ? pick(REVIEW_NOTES) : status === "REJECTED" ? pick(REJECT_NOTES) : undefined,
        title: pick(titles),
        categoryId: cat.id,
        quantity,
        unit: cat.unitLabel,
      });
    }
  }

  events.sort((a, b) => a.date.getTime() - b.date.getTime());

  const balances = new Map<string, { balance: number; earned: number }>();
  for (const s of students) balances.set(s.id, { balance: 0, earned: 0 });

  const txRows: {
    userId: string;
    type: "ACCRUAL";
    amount: number;
    balanceAfter: number;
    comment: string;
    deedIndex: number;
    createdById: string;
    createdAt: Date;
  }[] = [];

  // Иванов Иван переведён из 9А в 10А: старые дела должны остаться за 9А
  const transferDate = daysAgo(20);
  const classAt = (studentId: string, className: string | null, date: Date) => {
    if (studentId === students[0].id && date.getTime() < transferDate.getTime()) return "9А";
    return className;
  };

  const createdDeeds = [];
  for (const ev of events) {
    const author = students.find((s) => s.id === ev.studentId);
    const deed = await prisma.deed.create({
      data: {
        authorId: ev.studentId,
        categoryId: ev.categoryId,
        title: ev.title,
        description:
          ev.status === "PENDING"
            ? "Дело заявлено через приложение «Школьные дела», ожидает подтверждения куратора."
            : "Дело заявлено через приложение «Школьные дела» и проверено куратором.",
        quantity: ev.quantity,
        unit: ev.unit,
        points: ev.points,
        status: ev.status,
        eventDate: ev.date,
        createdAt: new Date(ev.date.getTime() - 3600 * 1000),
        reviewedById: ev.reviewerId,
        reviewedAt: ev.status === "PENDING" ? null : ev.date,
        completedAt: ev.status === "APPROVED" ? ev.date : null,
        classSnapshot: ev.status === "PENDING" ? null : classAt(ev.studentId, author?.className ?? null, ev.date),
        reviewNote: ev.note,
      },
    });
    createdDeeds.push(deed);

    if (ev.status === "APPROVED") {
      const b = balances.get(ev.studentId)!;
      b.balance += ev.points;
      b.earned += ev.points;
      txRows.push({
        userId: ev.studentId,
        type: "ACCRUAL",
        amount: ev.points,
        balanceAfter: b.balance,
        comment: `Подтверждено: ${ev.title}`,
        deedIndex: createdDeeds.length - 1,
        createdById: ev.reviewerId!,
        createdAt: new Date(ev.date.getTime() + 3600 * 1000),
      });
    }
  }

  console.log("→ история класса");
  await prisma.classChange.create({
    data: {
      userId: students[0].id,
      fromClass: "9А",
      toClass: "10А",
      authorId: admin.id,
      reason: "Перевод в 10 класс",
      createdAt: transferDate,
    },
  });

  console.log("→ транзакции и обмены");

  // Единый хронологический журнал: начисления, бонусы и обмены идут в порядке дат,
  // поэтому balanceAfter всегда соответствует состоянию счёта на момент операции.
  type LedgerEvent = {
    userId: string;
    date: Date;
    kind: "ACCRUAL" | "BONUS" | "SPEND";
    amount: number;
    comment: string;
    deedIndex?: number;
    createdById?: string;
    awardId?: string;
    balanceAfter?: number;
  };

  const ledger: LedgerEvent[] = txRows.map((t, idx) => ({
    userId: t.userId,
    // миллисекундный сдвиг делает время операций уникальным и сохраняет порядок
    date: new Date(t.createdAt.getTime() + idx),
    kind: "ACCRUAL" as const,
    amount: t.amount,
    comment: t.comment,
    deedIndex: t.deedIndex,
    createdById: t.createdById,
  }));

  for (const student of students.slice(0, 6)) {
    const bonus = [50, 100, 150][int(0, 2)];
    ledger.push({
      userId: student.id,
      date: new Date(daysAgo(29).getTime() + int(0, 12) * 3600 * 1000),
      kind: "BONUS",
      amount: bonus,
      comment: "Бонус за помощь в организации общешкольного события",
      createdById: admin.id,
    });
  }

  ledger.sort((a, b) => a.date.getTime() - b.date.getTime());

  const balance = new Map<string, number>();
  const earned = new Map<string, number>();
  const redeemedCount = new Map<string, number>();
  const stock = new Map(awards.map((a) => [a.id, a.stock]));
  for (const s of students) {
    balance.set(s.id, 0);
    earned.set(s.id, 0);
    redeemedCount.set(s.id, 0);
  }

  const finalLedger: LedgerEvent[] = [];

  for (let i = 0; i < ledger.length; i++) {
    const ev = ledger[i];
    const next = (balance.get(ev.userId) ?? 0) + ev.amount;
    balance.set(ev.userId, next);
    if (ev.amount > 0) earned.set(ev.userId, (earned.get(ev.userId) ?? 0) + ev.amount);
    finalLedger.push({ ...ev, balanceAfter: next });

    // сразу после крупного начисления ученик может обменять награду.
    // Время обмена ставим строго между текущим и следующим событием этого ученика,
    // чтобы цепочка balanceAfter оставалась монотонной.
    const already = redeemedCount.get(ev.userId) ?? 0;
    if (ev.kind === "ACCRUAL" && already < 2 && next >= 250 && rand() < 0.4 && ev.userId !== students[0].id) {
      const nextSame = ledger.slice(i + 1).find((e) => e.userId === ev.userId);
      let redeemAt = new Date(ev.date.getTime() + 60_000);
      if (nextSame && redeemAt >= nextSame.date) {
        redeemAt = new Date(nextSame.date.getTime() - 1_000);
      }
      const affordable = awards.filter((a) => (stock.get(a.id) ?? 0) > 0 && a.price <= next);
      if (affordable.length > 0 && (!nextSame || redeemAt > ev.date)) {
        const award = pick(affordable);
        const after = next - award.price;
        balance.set(ev.userId, after);
        redeemedCount.set(ev.userId, already + 1);
        stock.set(award.id, (stock.get(award.id) ?? 1) - 1);
        finalLedger.push({
          userId: ev.userId,
          date: redeemAt,
          kind: "SPEND",
          amount: -award.price,
          comment: `Обмен на награду: ${award.title}`,
          awardId: award.id,
          balanceAfter: after,
        });
      }
    }
  }

  for (const ev of finalLedger) {
    if (ev.kind === "SPEND") {
      await prisma.redemption.create({
        data: {
          userId: ev.userId,
          awardId: ev.awardId!,
          price: -ev.amount,
          code: "КП-" + Math.random().toString(36).slice(2, 7).toUpperCase(),
          status: rand() < 0.7 ? "USED" : "ISSUED",
          createdAt: ev.date,
        },
      });
      await prisma.transaction.create({
        data: {
          userId: ev.userId,
          type: "SPEND",
          amount: ev.amount,
          balanceAfter: ev.balanceAfter!,
          comment: ev.comment,
          createdAt: ev.date,
        },
      });
    } else if (ev.kind === "BONUS") {
      await prisma.transaction.create({
        data: {
          userId: ev.userId,
          type: "BONUS",
          amount: ev.amount,
          balanceAfter: ev.balanceAfter!,
          comment: ev.comment,
          createdById: ev.createdById,
          createdAt: ev.date,
        },
      });
    } else {
      await prisma.transaction.create({
        data: {
          userId: ev.userId,
          type: "ACCRUAL",
          amount: ev.amount,
          balanceAfter: ev.balanceAfter!,
          comment: ev.comment,
          deedId: createdDeeds[ev.deedIndex!].id,
          createdById: ev.createdById,
          createdAt: ev.date,
        },
      });
    }
  }

  for (const award of awards) {
    const left = stock.get(award.id) ?? award.stock;
    if (left !== award.stock) {
      await prisma.award.update({ where: { id: award.id }, data: { stock: left } });
    }
  }

  // финальные балансы и уровни
  for (const student of students) {
    const finalBalance = balance.get(student.id) ?? 0;
    const finalEarned = earned.get(student.id) ?? 0;
    await prisma.user.update({
      where: { id: student.id },
      data: { balance: finalBalance, totalEarned: finalEarned, level: levelFor(finalEarned) },
    });
  }

  // ------------------------------------------------------------------ выбывший ученик
  // Последний ученик выбыл из школы: его дела и задания остаются в статистике прошлых периодов.
  await prisma.user.update({
    where: { id: students[students.length - 1].id },
    data: { leftAt: daysAgo(10), leftReason: "Перевод в другую школу" },
  });

  // ------------------------------------------------------------------ задания от школы
  console.log("→ задания от администрации");
  const plusDays = (n: number) => new Date(Date.now() + n * 24 * 3600 * 1000);
  const [ivanov, petrova, smirnov, kuznecova, sokolov] = students;

  const questTask = await prisma.task.create({
    data: {
      title: "Провести квест для 5-х классов",
      description:
        "Нужно провести школьный квест «Тайны старого Куркино» для двух пятых классов.\n" +
        "Что делать: придумать 5 станций, провести команды по маршруту, помочь с реквизитом.\n" +
        "Реквизит и сценарий выдаёт куратор в кабинете 214.",
      categoryId: categories[7].id, // своё организованное дело
      points: 180,
      quantity: 3,
      unit: categories[7].unitLabel,
      slots: 3,
      location: "Актовый зал, 2 этаж",
      eventDate: plusDays(6),
      deadline: plusDays(4),
      status: "OPEN",
      links: [{ title: "Сценарий квеста", url: "https://disk.yandex.ru/school1298/quest-scenario" }],
      photoPolicy: "OPTIONAL",
      needsApproval: true,
      audienceParallels: [5],
      createdById: admin.id,
    },
  });

  const ecoTask = await prisma.task.create({
    data: {
      title: "Помочь на общешкольном субботнике",
      description:
        "Субботник на территории школы: уборка листвы, покраска бордюров, разбор инвентаря.\n" +
        "Возьмите перчатки, остальной инвентарь выдадут на месте. Сбор у главного входа.",
      categoryId: categories[3].id, // экоакция
      photoPolicy: "REQUIRED",
      needsApproval: false,
      points: 40,
      quantity: 1,
      unit: categories[3].unitLabel,
      slots: 5,
      location: "Школьный двор, главный вход",
      eventDate: plusDays(3),
      deadline: plusDays(2),
      status: "OPEN",
      createdById: staff[1].id,
    },
  });

  const videoTask = await prisma.task.create({
    data: {
      title: "Снять видео о Дне учителя",
      description:
        "Смонтировать трёхминутный ролик о Дне учителя: собрать поздравления классов, сделать титры, " +
        "подобрать музыку. Материал отснят медиацентром.",
      categoryId: categories[4].id, // медиацентр
      photoPolicy: "OPTIONAL",
      needsApproval: true,
      links: [{ title: "Пример ролика", url: "https://vk.com/school1298?w=wall-example-teacher-day" }],
      points: 70,
      quantity: 2,
      unit: categories[4].unitLabel,
      slots: 1,
      location: "Медиацентр, каб. 118",
      eventDate: daysAgo(3),
      deadline: daysAgo(5),
      status: "CLOSED",
      createdById: admin.id,
    },
  });

  // отклики: назначен и ждёт подтверждения
  const questMain = await prisma.taskApplication.create({
    data: {
      taskId: questTask.id,
      studentId: ivanov.id,
      message: "Готов провести квест для 5А и 5Б. Уточните, нужно ли готовить реквизит самому?",
      status: "APPROVED",
      decidedAt: daysAgo(1),
      decidedById: admin.id,
    },
  });
  await prisma.taskMessage.createMany({
    data: [
      {
        applicationId: questMain.id,
        authorId: ivanov.id,
        text: "Готов провести квест для 5А и 5Б. Нужно ли готовить реквизит самому?",
        createdAt: daysAgo(2),
      },
      {
        applicationId: questMain.id,
        authorId: admin.id,
        text: "Реквизит выдадим в кабинете 214 за день до квеста. От вас — сценарий и две команды помощников.",
        createdAt: daysAgo(1),
      },
      {
        applicationId: questMain.id,
        authorId: admin.id,
        text: "Вы назначены на задание. Ждём вас — после выполнения начислим курпоинты.",
        createdAt: daysAgo(1),
      },
    ],
  });

  const questSecond = await prisma.taskApplication.create({
    data: {
      taskId: questTask.id,
      studentId: smirnov.id,
      message: "Могу провести только для 5А: у меня тренировка в 15:00. Такой вариант подойдёт?",
      status: "PENDING",
    },
  });
  await prisma.taskMessage.create({
    data: {
      applicationId: questSecond.id,
      authorId: smirnov.id,
      text: "Могу провести только для 5А: тренировка в 15:00. Такой вариант подойдёт?",
      createdAt: daysAgo(1),
    },
  });

  await prisma.taskApplication.create({
    data: {
      taskId: questTask.id,
      studentId: sokolov.id,
      message: "Хочу помочь с квестом.",
      status: "REJECTED",
      note: "Нужен опыт проведения мероприятий — попробуйте в следующий раз",
      decidedAt: daysAgo(1),
      decidedById: admin.id,
    },
  });

  await prisma.taskApplication.create({
    data: {
      taskId: ecoTask.id,
      studentId: petrova.id,
      message: "Приду на субботник, могу взять ещё двух человек из класса.",
      status: "PENDING",
    },
  });
  await prisma.taskApplication.create({
    data: {
      taskId: ecoTask.id,
      studentId: kuznecova.id,
      message: "Свободна после 14:00 — успею?",
      status: "PENDING",
    },
  });

  // выполненное задание: начисляем КП и пишем операцию в журнал
  const videoDone = await prisma.taskApplication.create({
    data: {
      taskId: videoTask.id,
      studentId: petrova.id,
      message: "Смонтирую ролик, есть опыт в Premiere.",
      status: "COMPLETED",
      decidedAt: daysAgo(4),
      decidedById: admin.id,
      completedAt: daysAgo(2),
      classSnapshot: petrova.className,
      proofUrl: "https://disk.yandex.ru/i/teacher-day-video",
      proofAt: daysAgo(3),
    },
  });

  // архивные участия для отчётов: разные классы и даты в пределах месяца
  await prisma.taskApplication.createMany({
    data: [
      {
        taskId: questTask.id,
        studentId: students[7].id,
        message: "Участие подтверждено куратором (архив).",
        status: "COMPLETED",
        decidedAt: daysAgo(13),
        decidedById: admin.id,
        completedAt: daysAgo(12),
        classSnapshot: students[7].className,
      },
      {
        taskId: ecoTask.id,
        studentId: students[13].id,
        message: "Участие подтверждено куратором (архив).",
        status: "COMPLETED",
        decidedAt: daysAgo(10),
        decidedById: admin.id,
        completedAt: daysAgo(9),
        classSnapshot: students[13].className,
      },
      {
        taskId: videoTask.id,
        studentId: students[21].id,
        message: "Участие подтверждено куратором (архив).",
        status: "COMPLETED",
        decidedAt: daysAgo(7),
        decidedById: admin.id,
        completedAt: daysAgo(6),
        classSnapshot: students[21].className,
      },
    ],
    skipDuplicates: true,
  });
  await prisma.taskMessage.createMany({
    data: [
      {
        applicationId: videoDone.id,
        authorId: petrova.id,
        text: "Смонтирую ролик, есть опыт в Premiere. Нужны исходники с линейки.",
        createdAt: daysAgo(5),
      },
      {
        applicationId: videoDone.id,
        authorId: admin.id,
        text: "Исходники в папке медиацентра, доступ выдал.",
        createdAt: daysAgo(4),
      },
      {
        applicationId: videoDone.id,
        authorId: admin.id,
        text: `Задание засчитано. Начислено ${videoTask.points} КП. Спасибо!`,
        createdAt: daysAgo(2),
      },
    ],
  });

  const petrovaFresh = await prisma.user.findUniqueOrThrow({ where: { id: petrova.id } });
  const petrovaBalance = petrovaFresh.balance + videoTask.points;
  const petrovaEarned = petrovaFresh.totalEarned + videoTask.points;
  await prisma.transaction.create({
    data: {
      userId: petrova.id,
      type: "ACCRUAL",
      amount: videoTask.points,
      balanceAfter: petrovaBalance,
      comment: `Задание выполнено: ${videoTask.title}`,
      applicationId: videoDone.id,
      createdById: admin.id,
      createdAt: daysAgo(2),
    },
  });
  await prisma.user.update({
    where: { id: petrova.id },
    data: { balance: petrovaBalance, totalEarned: petrovaEarned, level: levelFor(petrovaEarned) },
  });
  await prisma.auditLog.createMany({
    data: [
      { actorId: admin.id, action: "SEED_COMPLETED", entity: "System", meta: { students: students.length, deeds: events.length } },
      { actorId: admin.id, action: "USER_APPROVED", entity: "User", entityId: students[0].id, meta: { note: "демо-подтверждение" } },
    ],
  });

  const stats = {
    users: await prisma.user.count(),
    students: await prisma.user.count({ where: { role: "STUDENT", status: "ACTIVE" } }),
    pending: await prisma.user.count({ where: { status: "PENDING" } }),
    deeds: await prisma.deed.count(),
    approved: await prisma.deed.count({ where: { status: "APPROVED" } }),
    transactions: await prisma.transaction.count(),
    redemptions: await prisma.redemption.count(),
    points: (await prisma.transaction.aggregate({ where: { amount: { gt: 0 } }, _sum: { amount: true } }))._sum.amount,
  };
  console.log("✓ готово", stats);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());


