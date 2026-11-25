import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/db";

export type LevelRow = { name: string; icon: string; min: number; next: number | null };

export const DEFAULT_LEVELS: LevelRow[] = [
  { name: "Новичок", icon: "🌱", min: 0, next: 100 },
  { name: "Помощник", icon: "🤝", min: 100, next: 300 },
  { name: "Организатор", icon: "🚀", min: 300, next: 600 },
  { name: "Амбассадор", icon: "🏅", min: 600, next: null },
];

/** Уровни из БД (кэш на запрос), с порогами и подсказкой «до следующего». */
export const getLevels = cache(async (): Promise<LevelRow[]> => {
  const rows = await prisma.level.findMany({ where: { isActive: true }, orderBy: { minTotalEarned: "asc" } });
  if (rows.length === 0) return DEFAULT_LEVELS;
  return rows.map((r, i) => ({
    name: r.name,
    icon: r.icon,
    min: r.minTotalEarned,
    next: rows[i + 1] ? rows[i + 1].minTotalEarned : null,
  }));
});

/** Синхронный расчёт уровня по готовому списку (для компонентов). */
export function levelForWith(totalEarned: number, levels: LevelRow[]) {
  let current = levels[0];
  for (const l of levels) if (totalEarned >= l.min) current = l;
  return current;
}

export function levelProgressWith(totalEarned: number, levels: LevelRow[]) {
  const lvl = levelForWith(totalEarned, levels);
  const next = lvl.next;
  if (next === null) return { percent: 100, left: 0, level: lvl };
  const span = next - lvl.min;
  const percent = Math.min(100, Math.max(0, Math.round(((totalEarned - lvl.min) / span) * 100)));
  return { percent, left: Math.max(0, next - totalEarned), level: lvl };
}