import type { PhotoPolicy, TaskStatus } from "@prisma/client";

export type DemoTasks = {
  id: string;
  title: string;
  description: string;
  categoryCode: string;
  points: number;
  slots: number;
  /** через сколько дней от сегодня событие (может быть отрицательным для прошедших) */
  inDays: number;
  location: string;
  needsApproval: boolean;
  photoPolicy: PhotoPolicy;
  hot: boolean;
  minTotalEarned: number;
  audienceParallels: number[];
  status: TaskStatus;
  links?: { title: string; url: string }[];
};

/**
 * Набор демонстрационных заданий для показа руководству и прогонов на тестовом
 * стенде: разные категории, суммы, условия входа, форматы подтверждения и статусы.
 * Скрипт сидирования идемпотентный — задания ищутся по названию.
 */
export const DEMO_TASKS: DemoTasks[] = [
  {
    id: "demo-task-01",
    title: "Помочь на школьной ярмарке добрых дел",
    description:
      "Помогаем на благотворительной ярмарке: расставить столы, встретить гостей, помочь младшим с покупками и убрать площадку после закрытия. Форма одежды — школьная, сменная обувь обязательна.",
    categoryCode: "добрые-дела",
    points: 220,
    slots: 8,
    inDays: 5,
    location: "Актовый зал, 1 этаж",
    needsApproval: false,
    photoPolicy: "OPTIONAL",
    hot: true,
    minTotalEarned: 0,
    audienceParallels: [],
    status: "OPEN",
  },
  {
    id: "demo-task-02",
    title: "Сопроводить первоклассников на экскурсию в музей",
    description:
      "Нужны 6 старшеклассников: помочь малышам одеться, держать строй по дороге, следить за порядком в музее. Взрослые тоже едут, но без помощников не справляемся.",
    categoryCode: "добрые-дела",
    points: 280,
    slots: 6,
    inDays: 12,
    location: "Сбор у главного входа",
    needsApproval: true,
    photoPolicy: "OPTIONAL",
    hot: false,
    minTotalEarned: 100,
    audienceParallels: [8, 9, 10, 11],
    status: "OPEN",
  },
  {
    id: "demo-task-03",
    title: "Оформить стенгазету к декаде математики",
    description:
      "Собрать материал по классам, нарисовать плакат, аккуратно оформить подписи и повесить на стенд у кабинета 208. Материалы и краски выдаёт учитель математики.",
    categoryCode: "творчество",
    points: 150,
    slots: 4,
    inDays: 8,
    location: "Кабинет 208",
    needsApproval: false,
    photoPolicy: "REQUIRED",
    hot: false,
    minTotalEarned: 0,
    audienceParallels: [],
    status: "OPEN",
    links: [{ title: "Пример оформления", url: "https://school1298.example/math-week" }],
  },
  {
    id: "demo-task-04",
    title: "Провести зарядку для младших классов",
    description:
      "Подготовить комплекс из 8 упражнений с музыкой и провести зарядку перед первым уроком для 3–4 классов. Длительность — 10 минут, инвентарь не нужен.",
    categoryCode: "спорт",
    points: 180,
    slots: 2,
    inDays: 7,
    location: "Спортивная площадка",
    needsApproval: true,
    photoPolicy: "NONE",
    hot: false,
    minTotalEarned: 0,
    audienceParallels: [9, 10, 11],
    status: "OPEN",
  },
  {
    id: "demo-task-05",
    title: "Помочь с разбором учебников в библиотеке",
    description:
      "Разобрать сданные учебники по классам и предметам, подписать стеллажи, аккуратно расставить книги. Работа в библиотеке, 1,5–2 часа.",
    categoryCode: "учёба",
    points: 90,
    slots: 5,
    inDays: 4,
    location: "Библиотека, 2 этаж",
    needsApproval: false,
    photoPolicy: "NONE",
    hot: false,
    minTotalEarned: 0,
    audienceParallels: [],
    status: "OPEN",
  },
  {
    id: "demo-task-06",
    title: "Субботник во внутреннем дворе школы",
    description:
      "Убираем листья и мусор во внутреннем дворе, приводим в порядок клумбы, готовим их к зиме. Перчатки и мешки выдаём, приходите в старой одежде.",
    categoryCode: "экология",
    points: 200,
    slots: 20,
    inDays: 9,
    location: "Внутренний двор, сбор у ворот",
    needsApproval: false,
    photoPolicy: "REQUIRED",
    hot: true,
    minTotalEarned: 0,
    audienceParallels: [],
    status: "OPEN",
  },
  {
    id: "demo-task-07",
    title: "Раздельный сбор: подготовить контейнеры и плакаты",
    description:
      "Сделать и распечатать памятки по раздельному сбору, подписать контейнеры (бумага, пластик, стекло), провести пятиминутку в двух младших классах.",
    categoryCode: "экология",
    points: 130,
    slots: 3,
    inDays: 14,
    location: "Кабинет 103",
    needsApproval: false,
    photoPolicy: "OPTIONAL",
    hot: false,
    minTotalEarned: 0,
    audienceParallels: [7, 8, 9, 10, 11],
    status: "OPEN",
  },
  {
    id: "demo-task-08",
    title: "Помочь на школьном спортивном празднике",
    description:
      "Помощь судейской бригаде: считать очки, разводить команды по этапам, следить за порядком у инвентаря. Занятость — весь праздник, укажите в отклике, на какой половине сможете.",
    categoryCode: "спорт",
    points: 260,
    slots: 10,
    inDays: 18,
    location: "Большой спортзал",
    needsApproval: true,
    photoPolicy: "NONE",
    hot: true,
    minTotalEarned: 100,
    audienceParallels: [8, 9, 10, 11],
    status: "OPEN",
  },
  {
    id: "demo-task-09",
    title: "Сделать фоторепортаж с дня открытых дверей",
    description:
      "Нужны 2 фотографа с камерой или хорошим телефоном: снять 30–40 кадров гостей и волонтёров, вечером прислать отобранные 10 фото куратору.",
    categoryCode: "творчество",
    points: 240,
    slots: 2,
    inDays: 11,
    location: "Холл, 1 этаж",
    needsApproval: true,
    photoPolicy: "REQUIRED",
    hot: false,
    minTotalEarned: 300,
    audienceParallels: [9, 10, 11],
    status: "OPEN",
  },
  {
    id: "demo-task-10",
    title: "Собрать корм и игрушки для приюта",
    description:
      "Организовать сбор корма и игрушек по классам, упаковать коробки, аккуратно составить список собранного. Передача в приют — в субботу, поможем с погрузкой.",
    categoryCode: "добрые-дела",
    points: 170,
    slots: 7,
    inDays: 16,
    location: "Вестибюль, стол у охраны",
    needsApproval: false,
    photoPolicy: "OPTIONAL",
    hot: false,
    minTotalEarned: 0,
    audienceParallels: [],
    status: "OPEN",
  },
  {
    id: "demo-task-11",
    title: "Помочь организовать интеллектуальную игру для 8 классов",
    description:
      "Подготовить вопросы по истории и географии, провести три раунда, вести счёт. Игра проходит в актовом зале, участников — 6 команд.",
    categoryCode: "учёба",
    points: 210,
    slots: 4,
    inDays: 21,
    location: "Актовый зал",
    needsApproval: true,
    photoPolicy: "NONE",
    hot: false,
    minTotalEarned: 100,
    audienceParallels: [10, 11],
    status: "OPEN",
  },
  {
    id: "demo-task-12",
    title: "Украсить класс к новому году",
    description:
      "Придумать и сделать украшения из бумаги, оформить окна и классный уголок, сфотографировать результат для общей галереи. Материалы — в кабинете класса.",
    categoryCode: "творчество",
    points: 120,
    slots: 6,
    inDays: 25,
    location: "Свой класс",
    needsApproval: false,
    photoPolicy: "REQUIRED",
    hot: false,
    minTotalEarned: 0,
    audienceParallels: [5, 6, 7, 8],
    status: "OPEN",
  },
  {
    id: "demo-task-13",
    title: "Помочь на родительском собрании",
    description:
      "Встретить родителей, показать дорогу в актовый зал, помочь с рассадкой и раздать памятки. Нужна аккуратность и спокойный тон — вы лицо школы.",
    categoryCode: "school-help",
    points: 80,
    slots: 3,
    inDays: 6,
    location: "Вестибюль, 1 этаж",
    needsApproval: false,
    photoPolicy: "NONE",
    hot: false,
    minTotalEarned: 0,
    audienceParallels: [9, 10, 11],
    status: "OPEN",
  },
  {
    id: "demo-task-14",
    title: "Провести мастер-класс «Как безопасно в интернете»",
    description:
      "Подготовить короткую презентацию (10–12 слайдов) и провести занятие для 6 классов: пароли, фишинг, время в соцсетях. Презентацию заранее показать куратору.",
    categoryCode: "school-help",
    points: 300,
    slots: 2,
    inDays: 20,
    location: "Кабинет информатики",
    needsApproval: true,
    photoPolicy: "OPTIONAL",
    hot: false,
    minTotalEarned: 300,
    audienceParallels: [8, 9, 10, 11],
    status: "OPEN",
    links: [{ title: "Памятка по безопасности", url: "https://school1298.example/safety" }],
  },
  {
    id: "demo-task-15",
    title: "Выпустить школьную газету за ноябрь",
    description:
      "Собрать новости месяца, взять два интервью у учителей, сверстать полосу. Задание уже выполнено — оставлено для истории и отчётов.",
    categoryCode: "творчество",
    points: 190,
    slots: 3,
    inDays: -20,
    location: "Медиацентр",
    needsApproval: true,
    photoPolicy: "NONE",
    hot: false,
    minTotalEarned: 0,
    audienceParallels: [9, 10, 11],
    status: "CLOSED",
  },
];
