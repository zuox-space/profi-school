import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { DEFAULT_LEVELS, levelForWith, levelProgressWith, type LevelRow } from "@/lib/levels-core";

export { DEFAULT_LEVELS, levelForWith, levelProgressWith };
export type { LevelRow };

/** Уровни из БД (кэш на запрос), с порогами и подсказкой «до следующего». */
export const getLevels = cache(async (): Promise<LevelRow[]> => {
  const rows = await prisma.level.findMany({ where: { isActive: true }, orderBy: { minTotalEarned: "asc" } });
  if (rows.length === 0) return DEFAULT_LEVELS;
  return rows.map((r, i) => ({
    id: r.id,
    name: r.name,
    icon: r.icon,
    min: r.minTotalEarned,
    next: rows[i + 1] ? rows[i + 1].minTotalEarned : null,
  }));
});
