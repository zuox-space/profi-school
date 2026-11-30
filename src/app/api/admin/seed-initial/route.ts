import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Первичное наполнение: уровни, категории, награды и персонажи уровней.
 * Идемпотентно — уже существующие записи не дублируются.
 * Защищено переменной SEED_TOKEN: без неё (или с неверным токеном) — 401.
 */
const LEVELS = [
  { name: "Новичок", icon: "🌱", minTotalEarned: 0 },
  { name: "Помощник", icon: "🤝", minTotalEarned: 1000 },
  { name: "Организатор", icon: "🚀", minTotalEarned: 3000 },
  { name: "Амбассадор", icon: "🏅", minTotalEarned: 9000 },
  { name: "Легенда школы", icon: "👑", minTotalEarned: 27000 },
];

const CATEGORIES = [
  { code: "добрые-дела", title: "Добрые дела", icon: "🤝", description: "Помощь младшим, ветеранам, приютам." },
  { code: "school-help", title: "Помощь школе", icon: "🏫", description: "Дела внутри школы: порядок, помощь staff, подготовка мероприятий." },
  { code: "спорт", title: "Спорт", icon: "⚽", description: "Помощь на соревнованиях и спортивных праздниках." },
  { code: "творчество", title: "Творчество", icon: "🎨", description: "Оформление, стенгазеты, фото и видео." },
  { code: "учёба", title: "Учёба", icon: "📚", description: "Помощь с уроками, наставничество, библиотека." },
  { code: "экология", title: "Экология", icon: "🌱", description: "Субботники, раздельный сбор, озеленение." },
];

const AWARDS = [
  {
    title: "Брелок «Движение первых»",
    emoji: "🔑",
    imageUrl: "/uploads/key.jpg",
    partner: "Движение первых",
    price: 200,
    stock: 18,
    description: "Металлический брелок со стрелой движения и фигуркой крокодила. Отличный подарок другу.",
  },
  {
    title: "Блокнот и ручки школы",
    emoji: "✏️",
    imageUrl: "/uploads/notebook.png",
    partner: "Школа № 1298",
    price: 250,
    stock: 10,
    description: "Набор фирменной канцелярии.",
  },
  {
    title: "Блокнот «Движение первых»",
    emoji: "📒",
    imageUrl: "/uploads/book.jpg",
    partner: "Движение первых",
    price: 250,
    stock: 15,
    description: "Блокнот на пружине, 80 листов в клетку, твёрдая обложка. Для планов и добрых дел.",
  },
  {
    title: "Кружка «Движение первых»",
    emoji: "☕",
    imageUrl: "/uploads/mug.jpg",
    partner: "Движение первых",
    price: 300,
    stock: 11,
    description: "Белая керамическая кружка с логотипом движения. 350 мл, можно в посудомоечную машину.",
  },
];

/** Персонажи: классы 1–3 тигр, 4–6 черепаха, 7–11 крокодил; у первых четырёх уровней. */
const CHARACTER_SLOTS = [
  { from: 1, to: 3, kind: "tiger" },
  { from: 4, to: 6, kind: "turtle" },
  { from: 7, to: 11, kind: "croc" },
];

export async function POST(request: Request) {
  const token = process.env.SEED_TOKEN;
  const provided = request.headers.get("x-seed-token") || new URL(request.url).searchParams.get("token");
  if (!token) {
    return NextResponse.json({ ok: false, error: "SEED_TOKEN не задан в окружении приложения" }, { status: 503 });
  }
  if (provided !== token) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const result = { levels: 0, categories: 0, awards: 0, characters: 0 };

  // уровни
  const levelIds: string[] = [];
  for (const level of LEVELS) {
    const existing = await prisma.level.findFirst({ where: { name: level.name }, select: { id: true } });
    if (existing) {
      levelIds.push(existing.id);
      continue;
    }
    const created = await prisma.level.create({ data: { ...level, isActive: true }, select: { id: true } });
    levelIds.push(created.id);
    result.levels += 1;
  }

  // категории
  for (const category of CATEGORIES) {
    const existing = await prisma.category.findFirst({ where: { code: category.code }, select: { id: true } });
    if (existing) continue;
    await prisma.category.create({
      data: { ...category, unitLabel: "задание", pointsPerUnit: 0, isActive: true },
    });
    result.categories += 1;
  }

  // награды
  for (const award of AWARDS) {
    const existing = await prisma.award.findFirst({ where: { title: award.title }, select: { id: true } });
    if (existing) continue;
    await prisma.award.create({ data: { ...award, isActive: true } });
    result.awards += 1;
  }

  // персонажи уровней: для каждого из первых четырёх уровней — если своих настроек ещё нет
  for (const [index, levelId] of levelIds.slice(0, 4).entries()) {
    const existing = await prisma.levelCharacter.count({ where: { levelId } });
    if (existing > 0) continue;

    const slot = index < 1 ? 1 : index;
    for (const kind of CHARACTER_SLOTS) {
      await prisma.levelCharacter.create({
        data: { levelId, classFrom: kind.from, classTo: kind.to, imageUrl: `/characters/${kind.kind}-${slot}.png` },
      });
      result.characters += 1;
    }
  }

  const totals = {
    levels: await prisma.level.count(),
    categories: await prisma.category.count(),
    awards: await prisma.award.count(),
    characters: await prisma.levelCharacter.count(),
  };

  return NextResponse.json({ ok: true, created: result, totals });
}
