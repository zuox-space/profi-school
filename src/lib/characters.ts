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
 * Встроенная картинка персонажа по уровню (используется, пока в админке
 * не настроены свои фото в разделе «Уровни»).
 * 0 — Новичок (показываем как первый уровень), 1 — Помощник, 2 — Организатор,
 * 3 — Амбассадор, 4 — Легенда (корона, без фото).
 */
export function characterImage(className: string | null | undefined, levelIndex: number): string | null {
  const kind = characterKind(className);
  if (!kind) return null;
  const slot = levelIndex < 1 ? 1 : levelIndex;
  if (slot > 3) return null;
  return `/characters/${kind}-${slot}.png`;
}

export type LevelCharacterRow = {
  levelId: string;
  classFrom: number;
  classTo: number;
  imageUrl: string;
};

/**
 * Фото из настроек админки: ищем строку по уровню и классу ученика.
 * Если настройки нет — null, вызывающий код берёт встроенную картинку.
 */
export function pickLevelCharacter(
  rows: LevelCharacterRow[],
  levelId: string | undefined | null,
  className: string | null | undefined,
): string | null {
  if (!levelId) return null;
  const num = Number.parseInt(String(className || "").replace(/\D+/g, ""), 10);
  if (!Number.isFinite(num)) return null;

  const match = rows.find((row) => row.levelId === levelId && num >= row.classFrom && num <= row.classTo);
  return match?.imageUrl ?? null;
}
