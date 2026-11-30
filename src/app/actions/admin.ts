"use server";

import { revalidatePath } from "next/cache";
import { publishBalance, publishCounts } from "@/lib/realtime/publish";
import { flashRedirect } from "@/lib/flash-server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin, isStaff } from "@/lib/roles";
import { levelFor } from "@/lib/points";
import { normalizeClassName } from "@/lib/classes";
import { saveUploadedImage } from "@/lib/uploads";
import type { Role } from "@prisma/client";

const ROLES: Role[] = ["STUDENT", "CURATOR", "ADMIN"];

async function guardAdmin() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!isAdmin(user.role)) flashRedirect(`/dashboard`, "error", "forbidden");
  return user;
}

/** Куратору доступны награды и выдача кодов, но не роли, блокировки и ставки. */
async function guardStaff() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!isStaff(user.role)) flashRedirect(`/dashboard`, "error", "forbidden");
  return user;
}

/**
 * Смена класса ученика с записью в историю.
 * История нужна, чтобы старые дела и отчёты не «переезжали» вместе с ребёнком.
 */
async function changeClass(params: {
  userId: string;
  nextClass: string | null;
  authorId: string;
  reason?: string;
}) {
  const { userId, nextClass, authorId, reason } = params;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;

  const from = user.className;
  if (from === nextClass) return;

  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { className: nextClass } }),
    prisma.classChange.create({
      data: {
        userId,
        fromClass: from,
        toClass: nextClass || "",
        authorId,
        reason: reason || null,
      },
    }),
    prisma.auditLog.create({
      data: {
        actorId: authorId,
        action: "CLASS_CHANGED",
        entity: "User",
        entityId: userId,
        meta: { from, to: nextClass },
      },
    }),
  ]);
}

export async function approveUserAction(formData: FormData) {
  const admin = await guardAdmin();
  const id = String(formData.get("userId") || "");
  const roleInput = String(formData.get("role") || "") as Role | "";
  const fullName = String(formData.get("fullName") || "").trim();
  const emailInput = String(formData.get("email") || "").trim().toLowerCase();
  const classInput = String(formData.get("className") || "").trim();
  const position = String(formData.get("position") || "").trim();

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target || target.status !== "PENDING") flashRedirect(`/admin/requests`, "error", "not-pending");

  const role = roleInput && ROLES.includes(roleInput) ? roleInput : target.role;

  let className: string | null = target.className;
  if (role === "STUDENT" && classInput) {
    className = normalizeClassName(classInput);
    if (!className) flashRedirect(`/admin/requests`, "error", "user-class-format");
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id },
      data: {
        status: "ACTIVE",
        approvedAt: new Date(),
        approvedById: admin.id,
        rejectionNote: null,
        role,
        ...(fullName ? { fullName } : {}),
        ...(role === "STUDENT" ? { className } : {}),
        ...(position ? { position } : {}),
      },
    }),
    prisma.auditLog.create({
      data: { actorId: admin.id, action: "USER_APPROVED", entity: "User", entityId: id, meta: { email: target.email, role, className } },
    }),
  ]);

  if (role === "STUDENT" && className && className !== target.className) {
    await prisma.classChange.create({
      data: { userId: id, fromClass: target.className, toClass: className, authorId: admin.id, reason: "Уточнение при подтверждении" },
    });
  }

  await publishCounts();
  revalidatePath("/admin");
  flashRedirect(`/admin/requests`, "ok", "approved");
}

export async function rejectUserAction(formData: FormData) {
  const admin = await guardAdmin();
  const id = String(formData.get("userId") || "");
  const note = String(formData.get("note") || "").trim() || "Заявка отклонена администратором";
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) flashRedirect(`/admin/requests`, "error", "not-found");
  // отклонять можно только заявку, а не действующий аккаунт (иначе можно «выключить» админа)
  if (target.status !== "PENDING") flashRedirect(`/admin/requests`, "error", "not-pending");

  await prisma.$transaction([
    prisma.user.update({ where: { id }, data: { status: "REJECTED", rejectionNote: note } }),
    prisma.auditLog.create({
      data: { actorId: admin.id, action: "USER_REJECTED", entity: "User", entityId: id, meta: { note } },
    }),
  ]);
  await publishCounts();
  revalidatePath("/admin");
  flashRedirect(`/admin/requests`, "ok", "rejected");
}

export async function setRoleAction(formData: FormData) {
  const admin = await guardAdmin();
  const id = String(formData.get("userId") || "");
  const role = String(formData.get("role") || "") as Role;
  if (id === admin.id) flashRedirect(`/admin/users/${id}`, "error", "user-self-role");
  if (!ROLES.includes(role)) flashRedirect(`/admin/users/${id}`, "error", "not-found");

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) flashRedirect(`/admin/users`, "error", "not-found");

  await prisma.user.update({ where: { id }, data: { role } });
  await prisma.auditLog.create({
    data: { actorId: admin.id, action: "ROLE_CHANGED", entity: "User", entityId: id, meta: { role } },
  });
  revalidatePath("/admin");
  revalidatePath("/admin/users");
  flashRedirect(`/admin/users/${id}`, "ok", "user-role");
}

/** Редактирование профиля ученика/сотрудника: ФИО, класс, должность, привязки. */
export async function updateUserAction(formData: FormData) {
  const admin = await guardAdmin();
  const id = String(formData.get("userId") || "");
  const fullName = String(formData.get("fullName") || "").trim();
  const emailInput = String(formData.get("email") || "").trim().toLowerCase();
  const classInput = String(formData.get("className") || "").trim();
  const position = String(formData.get("position") || "").trim();
  const externalId = String(formData.get("externalId") || "").trim();
  const maxId = String(formData.get("maxId") || "").trim();
  const reason = String(formData.get("reason") || "").trim();

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) flashRedirect(`/admin/users`, "error", "not-found");

  // e-mail — это логин: проверяем формат и уникальность
  let email = target.email;
  if (emailInput && emailInput !== target.email) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailInput)) flashRedirect(`/admin/users/${id}`, "error", "user-email-format");
    const taken = await prisma.user.findUnique({ where: { email: emailInput }, select: { id: true } });
    if (taken && taken.id !== id) flashRedirect(`/admin/users/${id}`, "error", "user-email-taken");
    email = emailInput;
  }

  let className: string | null = target.className;
  if (target.role === "STUDENT" && classInput) {
    className = normalizeClassName(classInput);
    if (!className) flashRedirect(`/admin/users/${id}`, "error", "user-class-format");
  }

  await prisma.user.update({
    where: { id },
    data: {
      ...(fullName ? { fullName } : {}),
      ...(position ? { position } : {}),
      email,
      externalId: externalId || null,
      maxId: maxId || null,
    },
  });

  if (target.role === "STUDENT") {
    await changeClass({ userId: id, nextClass: className, authorId: admin.id, reason });
  }

  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      action: "USER_UPDATED",
      entity: "User",
      entityId: id,
      meta: { fullName, className: className ?? undefined, email: email !== target.email ? { from: target.email, to: email } : undefined },
    },
  });

  revalidatePath("/admin");
  revalidatePath("/profile");
  revalidatePath("/admin/users");
  flashRedirect(`/admin/users/${id}`, "ok", "user-updated");
}

/** Отметить ученика выбывшим из школы. История и статистика за прошлые периоды сохраняются. */
export async function markStudentLeftAction(formData: FormData) {
  const admin = await guardAdmin();
  const id = String(formData.get("userId") || "");
  const reason = String(formData.get("reason") || "").trim() || "Выбыл из школы";
  const back = formData.get("back") === "1";
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target || target.role !== "STUDENT") flashRedirect(`/admin/users`, "error", "not-found");

  await prisma.user.update({
    where: { id },
    data: back ? { leftAt: null, leftReason: null } : { leftAt: new Date(), leftReason: reason },
  });

  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      action: back ? "STUDENT_RETURNED" : "STUDENT_LEFT",
      entity: "User",
      entityId: id,
      meta: { reason, className: target.className },
    },
  });

  revalidatePath("/admin/users");
  revalidatePath("/reports");
  revalidatePath("/rating");
  flashRedirect(`/admin/users/${id}`, "ok", back ? "user-returned" : "user-left");
}

export async function blockUserAction(formData: FormData) {
  const admin = await guardAdmin();
  const id = String(formData.get("userId") || "");
  const action = String(formData.get("action") || "");
  const mode = action === "block" ? "block" : action === "unblock" ? "unblock" : null;
  if (!mode) flashRedirect(`/admin/users/${id}`, "error", "user-status-bad");
  if (id === admin.id) flashRedirect(`/admin/users/${id}`, "error", "user-self-block");

  const target = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true, status: true } });
  if (!target) flashRedirect(`/admin/users`, "error", "not-found");

  if (mode === "block" && target.role === "ADMIN") {
    const activeAdmins = await prisma.user.count({ where: { role: "ADMIN", status: "ACTIVE" } });
    if (activeAdmins <= 1) flashRedirect(`/admin/users/${id}`, "error", "last-admin");
  }

  await prisma.user.update({
    where: { id },
    data: { status: mode === "block" ? "BLOCKED" : "ACTIVE" },
  });
  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      action: mode === "block" ? "USER_BLOCKED" : "USER_UNBLOCKED",
      entity: "User",
      entityId: id,
      meta: { email: target.role },
    },
  });
  revalidatePath("/admin");
  revalidatePath("/admin/users");
  flashRedirect(`/admin/users/${id}`, "ok", "user-status");
}

export async function adjustPointsAction(formData: FormData) {
  const admin = await guardAdmin();
  const id = String(formData.get("userId") || "");
  const amount = Number(formData.get("amount"));
  const comment = String(formData.get("comment") || "").trim() || "Корректировка администратора";
  if (!Number.isFinite(amount) || amount === 0) flashRedirect(`/admin/users/${id}`, "error", "user-amount");

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) flashRedirect(`/admin/users`, "error", "not-found");

  const nextBalance = user.balance + amount;
  if (nextBalance < 0) flashRedirect(`/admin/users/${id}`, "error", "user-negative");

  const earned = amount > 0 ? user.totalEarned + amount : user.totalEarned;

  await prisma.$transaction([
    prisma.transaction.create({
      data: {
        userId: id,
        type: "ADJUSTMENT",
        amount,
        balanceAfter: nextBalance,
        comment,
        createdById: admin.id,
      },
    }),
    prisma.user.update({
      where: { id },
      data: { balance: nextBalance, totalEarned: earned, level: levelFor(earned).name },
    }),
    prisma.auditLog.create({
      data: { actorId: admin.id, action: "POINTS_ADJUSTED", entity: "User", entityId: id, meta: { amount, comment } },
    }),
  ]);

  await publishBalance(id);
  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/profile");
  flashRedirect(`/admin/users/${id}`, "ok", "user-points");
}

export async function saveRateAction(formData: FormData) {
  const admin = await guardAdmin();
  const id = String(formData.get("categoryId") || "");
  const isActive = formData.get("isActive") === "on";

  await prisma.category.update({ where: { id }, data: { isActive } });
  await prisma.auditLog.create({
    data: { actorId: admin.id, action: "CATEGORY_UPDATED", entity: "Category", entityId: id, meta: { isActive } },
  });
  revalidatePath("/admin/categories");
  revalidatePath("/tasks");
  flashRedirect(`/admin/categories`, "ok", "rate");
}

/** Новая категория (ставка) начисления. */
export async function createCategoryAction(formData: FormData) {
  await guardAdmin();
  const title = String(formData.get("title") || "").trim();
  const code = String(formData.get("code") || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
  const icon = String(formData.get("icon") || "✨").trim().slice(0, 4);

  if (title.length < 3) flashRedirect(`/admin/categories`, "error", "award-title");
  if (!code) flashRedirect(`/admin/categories`, "error", "award-title");

  // ставка больше не нужна: сумма задаётся в самом задании
  await prisma.category.create({ data: { title, code, pointsPerUnit: 0, unitLabel: "задание", icon } });
  revalidatePath("/admin/categories");
  revalidatePath("/tasks/new");
  flashRedirect(`/admin/categories`, "ok", "rate");
}

/** Уровень: создание или обновление порога. */
export async function saveLevelAction(formData: FormData) {
  await guardAdmin();
  const id = String(formData.get("levelId") || "");
  const name = String(formData.get("name") || "").trim();
  const icon = String(formData.get("icon") || "🌱").trim().slice(0, 4);
  const min = Number(formData.get("minTotalEarned"));

  if (name.length < 2) flashRedirect(`/admin/levels`, "error", "level-name");
  if (!Number.isFinite(min) || min < 0) flashRedirect(`/admin/levels`, "error", "rate");

  if (id) {
    await prisma.level.update({ where: { id }, data: { name, icon, minTotalEarned: Math.round(min) } });
  } else {
    await prisma.level.create({ data: { name, icon, minTotalEarned: Math.round(min) } });
  }
  revalidatePath("/admin/levels");
  revalidatePath("/dashboard");
  flashRedirect(`/admin/levels`, "ok", "level");
}

export async function createAwardAction(formData: FormData) {
  const admin = await guardStaff();
  const title = String(formData.get("title") || "").trim();
  const price = Number(formData.get("price"));
  const stock = Number(formData.get("stock"));
  const partner = String(formData.get("partner") || "").trim() || null;
  const emoji = String(formData.get("emoji") || "🎁").trim().slice(0, 4);
  const description = String(formData.get("description") || "").trim() || null;
  const imageInput = String(formData.get("imageUrl") || "").trim();
  const file = formData.get("image");
  const uploaded = file instanceof File ? await saveUploadedImage(file) : null;
  const imageUrl = uploaded || imageInput || null;

  if (title.length < 3) flashRedirect(`/admin/awards`, "error", "award-title");
  if (!Number.isFinite(price) || price <= 0) flashRedirect(`/admin/awards`, "error", "award-price");

  await prisma.award.create({
    data: { title, price: Math.round(price), stock: Number.isFinite(stock) ? Math.max(0, Math.round(stock)) : 0, partner, emoji, description, imageUrl },
  });
  revalidatePath("/admin");
  revalidatePath("/marketplace");
  flashRedirect(`/admin/awards`, "ok", "award");
}

/** Выдача награды по коду: куратор вводит код, видит товар и ученика, подтверждает выдачу. */
export async function issueRedemptionAction(formData: FormData) {
  const admin = await guardStaff();
  const code = String(formData.get("code") || "").trim().toUpperCase();
  if (!code) flashRedirect(`/admin/redemptions`, "error", "code-required");

  const redemption = await prisma.redemption.findUnique({
    where: { code },
    include: { award: true, user: true },
  });
  if (!redemption) flashRedirect(`/admin/redemptions`, "error", "not-found");
  if (redemption.status === "USED") flashRedirect(`/admin/redemptions`, "error", "already-used");
  if (redemption.status === "CANCELLED") flashRedirect(`/admin/redemptions`, "error", "cancelled");

  await prisma.$transaction([
    prisma.redemption.update({
      where: { id: redemption.id },
      data: { status: "USED", issuedById: admin.id },
    }),
    prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: "AWARD_ISSUED",
        entity: "Redemption",
        entityId: redemption.id,
        meta: { code, award: redemption.award.title, userId: redemption.userId },
      },
    }),
  ]);

  revalidatePath("/admin/redemptions");
  revalidatePath("/marketplace");
  flashRedirect(`/admin/redemptions`, "ok", "issued");
}

/** Поиск кода без выдачи (предпросмотр). */
export async function lookupRedemptionAction(formData: FormData) {
  await guardStaff();
  const code = String(formData.get("code") || "").trim().toUpperCase();
  if (!code) flashRedirect(`/admin/redemptions`, "error", "code-required");
  redirect(`/admin/redemptions?code=${encodeURIComponent(code)}`);
}

/** Редактирование награды: фото, название, описание, цена (старая цена сохраняется). */
export async function updateAwardAction(formData: FormData) {
  const admin = await guardStaff();
  const id = String(formData.get("awardId") || "");
  const award = await prisma.award.findUnique({ where: { id } });
  if (!award) flashRedirect(`/admin/awards`, "error", "not-found");

  const title = String(formData.get("title") || "").trim() || award.title;
  const description = String(formData.get("description") || "").trim() || null;
  const priceRaw = Number(formData.get("price"));
  const price = Number.isFinite(priceRaw) && priceRaw > 0 ? Math.round(priceRaw) : award.price;
  const stockRaw = Number(formData.get("stock"));
  const stock = Number.isFinite(stockRaw) ? Math.max(0, Math.round(stockRaw)) : award.stock;
  const partner = String(formData.get("partner") || "").trim() || null;
  const emoji = String(formData.get("emoji") || award.emoji).trim().slice(0, 4);
  const imageInput = String(formData.get("imageUrl") || "").trim();
  const file = formData.get("image");
  const uploaded = file instanceof File && file.size > 0 ? await saveUploadedImage(file) : null;
  const imageUrl = uploaded || imageInput || award.imageUrl;

  await prisma.award.update({
    where: { id },
    data: {
      title,
      description,
      price,
      stock,
      partner,
      emoji,
      imageUrl,
      previousPrice: price !== award.price ? award.price : award.previousPrice,
    },
  });

  await prisma.auditLog.create({ data: { actorId: admin.id, action: "AWARD_UPDATED", entity: "Award", entityId: id, meta: { price } } });
  revalidatePath("/admin/awards");
  revalidatePath("/marketplace");
  flashRedirect(`/marketplace`, "ok", "award");
}

/** Снять награду с продажи: архив, остаток 0. Купленные награды у учеников остаются. */
export async function archiveAwardAction(formData: FormData) {
  const admin = await guardStaff();
  const id = String(formData.get("awardId") || "");
  const award = await prisma.award.findUnique({ where: { id } });
  if (!award) flashRedirect(`/marketplace`, "error", "not-found");

  await prisma.award.update({ where: { id }, data: { archivedAt: new Date(), isActive: false, stock: 0 } });
  await prisma.auditLog.create({ data: { actorId: admin.id, action: "AWARD_ARCHIVED", entity: "Award", entityId: id } });

  revalidatePath("/marketplace");
  flashRedirect(`/marketplace`, "ok", "archived");
}

/** Вернуть награду на витрину. */
export async function restoreAwardAction(formData: FormData) {
  const admin = await guardStaff();
  const id = String(formData.get("awardId") || "");
  await prisma.award.update({ where: { id }, data: { archivedAt: null, isActive: true } });
  await prisma.auditLog.create({ data: { actorId: admin.id, action: "AWARD_RESTORED", entity: "Award", entityId: id } });

  revalidatePath("/marketplace");
  flashRedirect(`/marketplace`, "ok", "restored");
}

export async function toggleAwardAction(formData: FormData) {
  const admin = await guardStaff();
  const id = String(formData.get("awardId") || "");
  const award = await prisma.award.findUnique({ where: { id } });
  if (!award) flashRedirect(`/admin/awards`, "error", "not-found");
  await prisma.award.update({ where: { id }, data: { isActive: !award.isActive } });
  revalidatePath("/admin");
  revalidatePath("/marketplace");
  flashRedirect(`/admin/awards`, "ok", "award");
}


/** Привязка фото персонажа к уровню и диапазону классов (1–11). */
export async function saveLevelCharacterAction(formData: FormData) {
  await guardAdmin();

  const id = String(formData.get("characterId") || "");
  const levelId = String(formData.get("levelId") || "");
  const classFrom = Number.parseInt(String(formData.get("classFrom") || ""), 10);
  const classTo = Number.parseInt(String(formData.get("classTo") || ""), 10);
  const keepImage = String(formData.get("currentImage") || "");

  if (!levelId) flashRedirect(`/admin/levels`, "error", "level-name");
  if (!Number.isFinite(classFrom) || classFrom < 1 || classFrom > 11) flashRedirect(`/admin/levels`, "error", "user-class-format-range");
  if (!Number.isFinite(classTo) || classTo < classFrom || classTo > 11) flashRedirect(`/admin/levels`, "error", "user-class-format-range");

  const file = formData.get("image");
  const uploaded = file instanceof File && file.size > 0 ? await saveUploadedImage(file) : null;
  const imageUrl = uploaded ?? keepImage;
  if (!imageUrl) flashRedirect(`/admin/levels`, "error", "no-image");

  const existing = id
    ? await prisma.levelCharacter.findUnique({ where: { id } })
    : await prisma.levelCharacter.findFirst({ where: { levelId, classFrom, classTo } });

  if (existing) {
    await prisma.levelCharacter.update({ where: { id: existing.id }, data: { levelId, classFrom, classTo, imageUrl } });
  } else {
    await prisma.levelCharacter.create({ data: { levelId, classFrom, classTo, imageUrl } });
  }

  revalidatePath("/admin/levels");
  revalidatePath("/dashboard");
  flashRedirect(`/admin/levels`, "ok", "level");
}

/** Удаление привязки фото персонажа. */
export async function deleteLevelCharacterAction(formData: FormData) {
  await guardAdmin();
  const id = String(formData.get("characterId") || "");
  if (id) await prisma.levelCharacter.delete({ where: { id } }).catch(() => null);
  revalidatePath("/admin/levels");
  revalidatePath("/dashboard");
  flashRedirect(`/admin/levels`, "ok", "level");
}


/** Выдача награды из списка «ждут выдачи» — по id, а не по коду. */
export async function issueRedemptionByIdAction(formData: FormData) {
  const admin = await guardStaff();
  const id = String(formData.get("redemptionId") || "");
  if (!id) flashRedirect(`/admin/redemptions`, "error", "not-found");

  const redemption = await prisma.redemption.findUnique({ where: { id }, include: { award: true } });
  if (!redemption) flashRedirect(`/admin/redemptions`, "error", "not-found");
  if (redemption.status === "USED") flashRedirect(`/admin/redemptions`, "error", "already-used");
  if (redemption.status === "CANCELLED") flashRedirect(`/admin/redemptions`, "error", "cancelled");

  await prisma.$transaction([
    prisma.redemption.update({ where: { id }, data: { status: "USED", issuedById: admin.id } }),
    prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: "AWARD_ISSUED",
        entity: "Redemption",
        entityId: id,
        meta: { code: redemption.code, award: redemption.award.title, userId: redemption.userId },
      },
    }),
  ]);

  revalidatePath("/admin/redemptions");
  revalidatePath("/marketplace");
  flashRedirect(`/admin/redemptions`, "ok", "issued");
}
