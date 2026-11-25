"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

function code() {
  return "КП-" + Math.random().toString(36).slice(2, 7).toUpperCase();
}

export async function redeemAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "STUDENT") redirect("/marketplace?error=students-only");

  const awardId = String(formData.get("awardId") || "");
  const award = await prisma.award.findUnique({ where: { id: awardId } });
  if (!award || !award.isActive) redirect("/marketplace?error=award-unavailable");
  if (award.stock <= 0) redirect("/marketplace?error=out-of-stock");

  const fresh = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  if (fresh.balance < award.price) redirect("/marketplace?error=not-enough");

  const nextBalance = fresh.balance - award.price;

  await prisma.$transaction([
    prisma.redemption.create({
      data: {
        userId: fresh.id,
        awardId: award.id,
        price: award.price,
        code: code(),
        status: "ISSUED",
      },
    }),
    prisma.transaction.create({
      data: {
        userId: fresh.id,
        type: "SPEND",
        amount: -award.price,
        balanceAfter: nextBalance,
        comment: `Обмен на награду: ${award.title}`,
      },
    }),
    prisma.user.update({ where: { id: fresh.id }, data: { balance: nextBalance } }),
    prisma.award.update({ where: { id: award.id }, data: { stock: { decrement: 1 } } }),
    prisma.auditLog.create({
      data: { actorId: fresh.id, action: "AWARD_REDEEMED", entity: "Award", entityId: award.id, meta: { price: award.price } },
    }),
  ]);

  revalidatePath("/marketplace");
  revalidatePath("/dashboard");
  redirect("/marketplace?ok=redeemed");
}
