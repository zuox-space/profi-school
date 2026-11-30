"use server";

import { revalidatePath } from "next/cache";
import { flashRedirect } from "@/lib/flash-server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { NotEnoughPointsError, spendPoints } from "@/lib/services/points";

/** Код получения награды: КП-XXXXX, без похожих символов (0/O, 1/I). */
function code() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 5; i += 1) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `КП-${out}`;
}

/** Внутренние ошибки: нужны, чтобы откатить транзакцию и показать понятный текст. */
class OutOfStockError extends Error {}

/**
 * Обмен курпоинтов на награду.
 * Деньги списываются атомарно: списание проходит только если на балансе хватает
 * (updateMany с условием balance >= price), поэтому параллельные запросы
 * не могут увести баланс в минус и выдать награду дважды.
 */
export async function redeemAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "STUDENT") flashRedirect(`/marketplace`, "error", "students-only");

  const awardId = String(formData.get("awardId") || "");
  const award = await prisma.award.findUnique({ where: { id: awardId } });
  if (!award || !award.isActive || award.archivedAt) flashRedirect(`/marketplace`, "error", "award-unavailable");
  if (award.stock <= 0) flashRedirect(`/marketplace`, "error", "out-of-stock");
  if (user.balance < award.price) flashRedirect(`/marketplace`, "error", "not-enough");

  try {
    await prisma.$transaction(async (tx) => {
      const stock = await tx.award.updateMany({
        where: { id: award.id, stock: { gt: 0 } },
        data: { stock: { decrement: 1 } },
      });
      if (stock.count === 0) throw new OutOfStockError();

      const redemption = await tx.redemption.create({
        data: { userId: user.id, awardId: award.id, price: award.price, code: code(), status: "ISSUED" },
      });

      await spendPoints(tx, {
        userId: user.id,
        amount: award.price,
        comment: `Обмен на награду: ${award.title}`,
        redemptionId: redemption.id,
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "AWARD_REDEEMED",
          entity: "Award",
          entityId: award.id,
          meta: { price: award.price, redemptionId: redemption.id },
        },
      });
    });
  } catch (error) {
    if (error instanceof NotEnoughPointsError) flashRedirect(`/marketplace`, "error", "not-enough");
    if (error instanceof OutOfStockError) flashRedirect(`/marketplace`, "error", "out-of-stock");
    throw error;
  }

  revalidatePath("/marketplace");
  revalidatePath("/dashboard");
  revalidatePath("/my-awards");
  flashRedirect(`/marketplace`, "ok", "redeemed");
}
