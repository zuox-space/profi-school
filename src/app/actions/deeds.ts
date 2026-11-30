"use server";

import { revalidatePath } from "next/cache";
import { flashRedirect } from "@/lib/flash-server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { canVerify } from "@/lib/roles";
import { levelFor, MAX_PENDING_DEEDS, WEEKLY_CATEGORY_LIMIT } from "@/lib/points";
import { publishBalance } from "@/lib/realtime/publish";

export type DeedState = { error?: string; ok?: boolean };

const schema = z.object({
  categoryId: z.string().min(1, "Выберите категорию"),
  title: z.string().min(5, "Название — не короче 5 символов").max(140),
  description: z.string().max(1000).optional(),
  quantity: z.coerce.number().min(0.5, "Минимум 0,5").max(24, "Максимум 24"),
  eventDate: z.string().min(1, "Укажите дату"),
});

export async function createDeedAction(_prev: DeedState, formData: FormData): Promise<DeedState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Сессия истекла, войдите заново" };
  if (user.role !== "STUDENT") return { error: "Заявлять дела могут только ученики" };

  const parsed = schema.safeParse({
    categoryId: String(formData.get("categoryId") || ""),
    title: String(formData.get("title") || "").trim(),
    description: String(formData.get("description") || "").trim() || undefined,
    quantity: formData.get("quantity"),
    eventDate: String(formData.get("eventDate") || ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Проверьте поля" };
  const d = parsed.data;

  const category = await prisma.category.findUnique({ where: { id: d.categoryId } });
  if (!category || !category.isActive) return { error: "Категория недоступна" };

  const pending = await prisma.deed.count({ where: { authorId: user.id, status: "PENDING" } });
  if (pending >= MAX_PENDING_DEEDS) {
    return { error: `На проверке уже ${pending} дел. Дождитесь решения куратора.` };
  }

  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const sameCategory = await prisma.deed.count({
    where: { authorId: user.id, categoryId: category.id, createdAt: { gte: weekAgo }, status: { in: ["PENDING", "APPROVED"] } },
  });
  if (sameCategory >= WEEKLY_CATEGORY_LIMIT) {
    return { error: `Не больше ${WEEKLY_CATEGORY_LIMIT} дел категории «${category.title}» в неделю` };
  }

  const eventDate = new Date(d.eventDate);
  if (Number.isNaN(eventDate.getTime())) return { error: "Некорректная дата" };
  if (eventDate.getTime() > Date.now() + 24 * 3600 * 1000) {
    return { error: "Дата дела не может быть в будущем" };
  }

  const points = Math.max(1, Math.round(category.pointsPerUnit * d.quantity));

  await prisma.deed.create({
    data: {
      authorId: user.id,
      categoryId: category.id,
      title: d.title,
      description: d.description,
      quantity: d.quantity,
      unit: category.unitLabel,
      points,
      eventDate,
      status: "PENDING",
    },
  });

  revalidatePath("/deeds");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function cancelDeedAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const id = String(formData.get("deedId") || "");
  const deed = await prisma.deed.findUnique({ where: { id } });
  if (!deed || deed.authorId !== user.id || deed.status !== "PENDING") {
    flashRedirect(`/deeds`, "error", "cannot-cancel");
  }
  await prisma.deed.delete({ where: { id } });
  revalidatePath("/deeds");
  revalidatePath("/dashboard");
  flashRedirect(`/deeds`, "ok", "cancelled");
}

export async function reviewDeedAction(formData: FormData) {
  const reviewer = await getCurrentUser();
  if (!reviewer) redirect("/login");
  if (!canVerify(reviewer.role)) flashRedirect(`/dashboard`, "error", "forbidden");

  const deedId = String(formData.get("deedId") || "");
  const decision = String(formData.get("decision") || "");
  const note = String(formData.get("note") || "").trim() || null;

  const deed = await prisma.deed.findUnique({ where: { id: deedId }, include: { author: true } });
  if (!deed || deed.status !== "PENDING") flashRedirect(`/deeds/queue`, "error", "already-reviewed");
  if (deed.authorId === reviewer.id) flashRedirect(`/deeds/queue`, "error", "self-verification");

  if (decision === "reject") {
    await prisma.deed.update({
      where: { id: deedId },
      data: { status: "REJECTED", reviewedById: reviewer.id, reviewedAt: new Date(), reviewNote: note },
    });
    revalidatePath("/deeds/queue");
    revalidatePath("/deeds");
    flashRedirect(`/deeds/queue`, "ok", "rejected");
  }

  const balance = await prisma.transaction.aggregate({ where: { userId: deed.authorId }, _sum: { amount: true } });
  const nextBalance = (balance._sum.amount ?? 0) + deed.points;
  const earned = deed.author.totalEarned + deed.points;
  const level = levelFor(earned).name;

  const decidedAt = new Date();
  // Фиксируем класс ребёнка на момент зачёта: перевод в другой класс
  // не должен «переписывать» историю старых дел и отчётов.
  const classSnapshot = deed.author.className ?? null;

  await prisma.$transaction([
    prisma.deed.update({
      where: { id: deedId },
      data: {
        status: "APPROVED",
        reviewedById: reviewer.id,
        reviewedAt: decidedAt,
        completedAt: decidedAt,
        classSnapshot,
        reviewNote: note,
        points: deed.points,
      },
    }),
    prisma.transaction.create({
      data: {
        userId: deed.authorId,
        type: "ACCRUAL",
        amount: deed.points,
        balanceAfter: nextBalance,
        comment: `Подтверждено: ${deed.title}`,
        deedId: deed.id,
        createdById: reviewer.id,
      },
    }),
    prisma.user.update({
      where: { id: deed.authorId },
      data: { balance: nextBalance, totalEarned: earned, level },
    }),
    prisma.auditLog.create({
      data: {
        actorId: reviewer.id,
        action: "DEED_APPROVED",
        entity: "Deed",
        entityId: deed.id,
        meta: { points: deed.points, studentId: deed.authorId, classSnapshot },
      },
    }),
  ]);

  await publishBalance(deed.authorId);
  revalidatePath("/deeds/queue");
  revalidatePath("/deeds");
  revalidatePath("/dashboard");
  flashRedirect(`/deeds/queue`, "ok", "approved");
}
