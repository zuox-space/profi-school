/** Уровни участия и правила начисления курпоинтов. */

export const LEVELS = [
  { name: "Новичок", min: 0, icon: "🌱", next: 100 },
  { name: "Помощник", min: 100, icon: "🤝", next: 300 },
  { name: "Организатор", min: 300, icon: "🚀", next: 600 },
  { name: "Амбассадор", min: 600, icon: "🏅", next: null as number | null },
];

export function levelFor(totalEarned: number) {
  let current = LEVELS[0];
  for (const l of LEVELS) if (totalEarned >= l.min) current = l;
  return current;
}

export function levelProgress(totalEarned: number) {
  const lvl = levelFor(totalEarned);
  if (lvl.next === null) return { percent: 100, left: 0, level: lvl };
  const prev = lvl.min;
  const span = lvl.next - prev;
  const done = totalEarned - prev;
  return {
    percent: Math.max(4, Math.min(100, Math.round((done / span) * 100))),
    left: Math.max(0, lvl.next - totalEarned),
    level: lvl,
  };
}

/** Ограничение антинакрутки: не больше N дел одной категории в неделю. */
export const WEEKLY_CATEGORY_LIMIT = 3;
/** Максимум дел «на проверке» одновременно. */
export const MAX_PENDING_DEEDS = 5;

export function formatPoints(n: number) {
  return new Intl.NumberFormat("ru-RU").format(n);
}

export function formatDate(d: Date | string) {
  return new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "long", year: "numeric" }).format(
    new Date(d),
  );
}

export function formatDateTime(d: Date | string) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(d));
}
