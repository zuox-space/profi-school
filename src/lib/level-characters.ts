import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { pickLevelCharacter, type LevelCharacterRow } from "@/lib/characters";

/** Все настроенные фото персонажей (уровень × диапазон классов). */
export const getLevelCharacters = cache(async (): Promise<LevelCharacterRow[]> => {
  const rows = await prisma.levelCharacter.findMany({
    orderBy: [{ classFrom: "asc" }, { createdAt: "asc" }],
    select: { levelId: true, classFrom: true, classTo: true, imageUrl: true },
  });
  return rows;
});

/** Фото персонажа для конкретного ученика: настройка админа или null. */
export async function characterForUser(
  levelId: string | undefined | null,
  className: string | null | undefined,
): Promise<string | null> {
  const rows = await getLevelCharacters();
  return pickLevelCharacter(rows, levelId, className);
}
