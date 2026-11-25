import io, re
base = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src"

p = base + r"\lib\levels.ts"
s = io.open(p, encoding="utf-8").read()

core = '''/** Чистая математика уровней — без зависимостей от Next.js, чтобы её можно было тестировать. */

export type LevelRow = { name: string; icon: string; min: number; next: number | null };

export const DEFAULT_LEVELS: LevelRow[] = [
  { name: "Новичок", icon: "🌱", min: 0, next: 1000 },
  { name: "Помощник", icon: "🤝", min: 1000, next: 3000 },
  { name: "Организатор", icon: "🚀", min: 3000, next: 9000 },
  { name: "Амбассадор", icon: "🏅", min: 9000, next: 27000 },
  { name: "Легенда школы", icon: "👑", min: 27000, next: null },
];

/** Уровень по сумме заработанных курпоинтов. */
export function levelForWith(totalEarned: number, levels: LevelRow[]): LevelRow {
  let current = levels[0];
  for (const l of levels) if (totalEarned >= l.min) current = l;
  return current;
}

/** Прогресс до следующего уровня: процент и остаток. */
export function levelProgressWith(totalEarned: number, levels: LevelRow[]) {
  const lvl = levelForWith(totalEarned, levels);
  const next = lvl.next;
  if (next === null) return { percent: 100, left: 0, level: lvl };
  const span = next - lvl.min;
  const percent = Math.min(100, Math.max(0, Math.round(((totalEarned - lvl.min) / span) * 100)));
  return { percent, left: Math.max(0, next - totalEarned), level: lvl };
}
'''
io.open(base + r"\lib\levels-core.ts", "w", encoding="utf-8", newline="\n").write(core)

# levels.ts: серверная часть + реэкспорт чистой математики
new_levels = '''import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { DEFAULT_LEVELS, type LevelRow } from "@/lib/levels-core";

export { DEFAULT_LEVELS, levelForWith, levelProgressWith };
export type { LevelRow };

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
'''
io.open(p, "w", encoding="utf-8", newline="\n").write(new_levels)

# тест — на чистом модуле
p = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\tests\unit\levels.test.ts"
s = io.open(p, encoding="utf-8").read()
s = s.replace('from "../../src/lib/levels"', 'from "../../src/lib/levels-core"')
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("levels split into core")