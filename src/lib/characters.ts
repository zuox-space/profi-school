export type CharacterKind = "tiger" | "turtle" | "croc";

/** Животное зависит от параллели: 1–3 тигр, 4–6 черепаха, 7–11 крокодил. */
export function characterKind(className?: string | null): CharacterKind | null {
  const num = Number.parseInt(String(className || "").replace(/\D+/g, ""), 10);
  if (!Number.isFinite(num) || num < 1 || num > 11) return null;
  if (num <= 3) return "tiger";
  if (num <= 6) return "turtle";
  return "croc";
}

/**
 * Картинка персонажа по уровню.
 * 0 — Новичок (без персонажа), 1 — Помощник, 2 — Организатор, 3 — Амбассадор, 4 — Легенда (корона).
 */
export function characterImage(className: string | null | undefined, levelIndex: number): string | null {
  const kind = characterKind(className);
  if (!kind) return null;
  // новичку пока временно даём картинку первого уровня
  const slot = levelIndex < 1 ? 1 : levelIndex;
  if (slot > 3) return null;
  return `/characters/${kind}-${slot}.png`;
}