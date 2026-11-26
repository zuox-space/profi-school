/** Чистая математика уровней — без зависимостей от Next.js, чтобы её можно было тестировать. */

export type LevelRow = { id?: string; name: string; icon: string; min: number; next: number | null };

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
