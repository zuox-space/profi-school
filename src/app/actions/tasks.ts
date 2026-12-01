"use server";

import path from "node:path";
import { flashRedirect } from "@/lib/flash-server";
import { mkdir as _mkdir, writeFile as _writeFile } from "node:fs/promises";

const fs = { mkdir: _mkdir, writeFile: _writeFile };

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getLevels, levelForWith } from "@/lib/levels";
import { saveProofImage } from "@/lib/uploads";
import { rateLimit } from "@/lib/rate-limit";
import { AlreadyProcessedError, accrueForApplication, chargePenalty } from "@/lib/services/points";
import { publishApplicationMessage, publishApplicationStatus, publishBalance, publishCounts, publishNotifications } from "@/lib/realtime/publish";
import { notifyTaskChat } from "@/lib/notifications/notify";

/** Внутренняя ошибка: заявку уже обработал параллельный запрос. */
class AlreadyRewardedError extends Error {}

import { getCurrentUser } from "@/lib/auth";
import { canManageTasks } from "@/lib/roles";
import { levelFor } from "@/lib/points";
import { parseLinks, parseParallels } from "@/lib/taskForm";
import { notify } from "@/lib/notifications/notify";
import type { ChatState } from "@/components/ChatForm";

async function manager() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canManageTasks(user.role)) flashRedirect(`/tasks`, "error", "forbidden");
  return user;
}

async function student() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "STUDENT") flashRedirect(`/tasks`, "error", "students-only");
  return user;
}

const createSchema = z.object({
  title: z.string().min(5, "Название — не короче 5 символов").max(140),
  description: z.string().min(10, "Опишите задачу подробнее").max(2000),
  categoryId: z.string().min(1, "Выберите категорию"),
  points: z.coerce.number().int("КП — целое число").min(1, "Минимум 1 КП").max(10000, "Максимум 10 000 КП"),
  slots: z.coerce.number().int().min(1).max(30),
  location: z.string().max(160).optional(),
  eventDate: z.string().min(1, "Укажите дату"),
  deadline: z.string().optional(),
  linksJson: z.string().max(4000).optional(),
  parallels: z.string().max(60).optional(),
  hot: z.boolean().default(false),
  photoPolicy: z.enum(["NONE", "OPTIONAL", "REQUIRED"]).default("NONE"),
  needsApproval: z.boolean().default(true),
  audience: z.string().max(200).optional(),
  minLevel: z.enum(["0", "100", "300", "600"]).default("0"),
});

export async function createTaskAction(formData: FormData) {
  const user = await manager();

  const parsed = createSchema.safeParse({
    title: String(formData.get("title") || "").trim(),
    description: String(formData.get("description") || "").trim(),
    categoryId: String(formData.get("categoryId") || ""),
    points: formData.get("points"),
    slots: formData.get("slots"),
    location: String(formData.get("location") || "").trim() || undefined,
    eventDate: String(formData.get("eventDate") || ""),
    deadline: String(formData.get("deadline") || "").trim() || undefined,
    linksJson: String(formData.get("linksJson") || "").trim() || undefined,
    parallels: String(formData.get("parallels") || "").trim() || undefined,
    hot: formData.get("hot") === "on",
    photoPolicy: (String(formData.get("photoPolicy") || "NONE") as "NONE" | "OPTIONAL" | "REQUIRED") || "NONE",
    needsApproval: formData.get("needsApproval") !== "off",
    audience: String(formData.get("audience") || "").trim() || undefined,
    minLevel: (String(formData.get("minLevel") || "0") as "0" | "100" | "300" | "600") || "0",
  });
  if (!parsed.success) {
    flashRedirect(`/tasks/new`, "error", parsed.error.issues[0]?.message || "Проверьте поля");
  }
  const d = parsed.data;

  const category = await prisma.category.findUnique({ where: { id: d.categoryId } });
  if (!category) flashRedirect(`/tasks/new`, "error", "Категория не найдена");

  const eventDate = new Date(d.eventDate);
  if (Number.isNaN(eventDate.getTime())) flashRedirect(`/tasks/new`, "error", "Некорректная дата");
  const deadline = d.deadline ? new Date(d.deadline) : null;

  const task = await prisma.task.create({
    data: {
      title: d.title,
      description: d.description,
      categoryId: category.id,
      // сумма фиксируется в момент создания задания и больше не зависит от категории
      points: d.points,
      quantity: 1,
      unit: "задание",
      slots: d.slots,
      location: d.location,
      eventDate,
      deadline,
      links: parseLinks(d.linksJson),
      hot: d.hot,
      // ссылка обязана быть валидной, если её указали
      photoPolicy: d.photoPolicy,
      needsApproval: d.needsApproval,
      audienceParallels: parseParallels(d.parallels),
      minTotalEarned: Number(d.minLevel) || 0,
      createdById: user.id,
      status: "OPEN",
    },
  });

  await prisma.auditLog.create({
    data: { actorId: user.id, action: "TASK_CREATED", entity: "Task", entityId: task.id, meta: { title: task.title } },
  });

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  flashRedirect(`/tasks/${task.id}`, "ok", "created");
}

/** Редактирование задания: название, описание, ссылки, условия — без потери истории. */
export async function updateTaskAction(formData: FormData) {
  await manager();
  const taskId = String(formData.get("taskId") || "");

  // отменённое задание не редактируем: оно уже закрыто и отклонено для учеников
  const existing = await prisma.task.findUnique({ where: { id: taskId }, select: { status: true } });
  if (!existing) flashRedirect(`/tasks`, "error", "not-found");
  if (existing.status === "CANCELLED") flashRedirect(`/tasks/${taskId}`, "error", "task-cancelled");
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const linksRaw = String(formData.get("linksJson") || "").trim();
  const hot = formData.get("hot") === "on";
  const photoPolicy = String(formData.get("photoPolicy") || "NONE") as "NONE" | "OPTIONAL" | "REQUIRED";
  const needsApproval = formData.get("needsApproval") !== "off";
  const parallels = String(formData.get("parallels") || "").trim();
  const minLevel = Number(String(formData.get("minLevel") || "0")) || 0;
  const points = Math.round(Number(String(formData.get("points") || "")) || 0);

  if (title.length < 5) flashRedirect(`/tasks/${taskId}/edit`, "error", "title");
  if (description.length < 10) flashRedirect(`/tasks/${taskId}/edit`, "error", "description");
  if (!Number.isFinite(points) || points < 1 || points > 10000) flashRedirect(`/tasks/${taskId}/edit`, "error", "points");

  const links = linksRaw.split("\n").map((s) => s.trim()).filter((s) => /^https?:\/\//i.test(s));

  await prisma.task.update({
    where: { id: taskId },
    data: {
      title,
      description,
      links,
      hot,
      photoPolicy,
      needsApproval,
      minTotalEarned: minLevel,
      points,
      audienceParallels: parseParallels(parallels),
    },
  });
  await prisma.auditLog.create({ data: { action: "TASK_UPDATED", entity: "Task", entityId: taskId, meta: { title } } });

  revalidatePath(`/tasks/${taskId}`);
  revalidatePath("/tasks");
  flashRedirect(`/tasks/${taskId}`, "ok", "updated");
}

export async function respondAction(formData: FormData) {
  const user = await student();
  const taskId = String(formData.get("taskId") || "");
  const message = String(formData.get("message") || "").trim().slice(0, 1000);

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { applications: true },
  });
  if (!task) flashRedirect(`/tasks`, "error", "not-found");
  if (task.status !== "OPEN") flashRedirect(`/tasks/${taskId}`, "error", "closed");

  // задание может быть только для конкретных классов и с минимального уровня
  const parallel = user.className ? parseInt(user.className, 10) : NaN;
  const inAudience = task.audienceParallels.length === 0 || task.audienceParallels.includes(parallel);
  if (!inAudience) flashRedirect(`/tasks/${taskId}`, "error", "audience");
  if (task.minTotalEarned > 0 && user.totalEarned < task.minTotalEarned) flashRedirect(`/tasks/${taskId}`, "error", "level");

  const taken = task.applications.filter((a) => a.status === "APPROVED" || a.status === "COMPLETED").length;
  const pending = task.applications.filter((a) => a.status === "PENDING").length;
  if (taken + pending >= task.slots) flashRedirect(`/tasks/${taskId}`, "error", "full");

  const existing = task.applications.find((a) => a.studentId === user.id);
  if (existing && existing.status === "WITHDRAWN") {
    // отзыв окончательный: вернуться к заданию нельзя
    flashRedirect(`/tasks/${taskId}`, "error", "withdrawn-locked");
  }
  if (existing && existing.status !== "REJECTED") {
    flashRedirect(`/tasks/${taskId}`, "error", "already");
  }

  // Задания без согласования ученик берёт сразу: отклик становится APPROVED.
  const autoApprove = !task.needsApproval;
  const autoStatus = autoApprove ? "APPROVED" : "PENDING";

  const application = existing
    ? await prisma.taskApplication.update({
        where: { id: existing.id },
        data: {
          status: autoStatus,
          message,
          note: null,
          decidedAt: autoApprove ? new Date() : null,
          decidedById: null,
          createdAt: new Date(),
        },
      })
    : await prisma.taskApplication.create({
        data: { taskId, studentId: user.id, message, status: autoStatus, decidedAt: autoApprove ? new Date() : null },
      });

  if (message) {
    await prisma.taskMessage.create({
      data: { applicationId: application.id, authorId: user.id, text: message },
    });
  }

  revalidatePath(`/tasks/${taskId}`);
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  flashRedirect(`/tasks/${taskId}`, "ok", autoApprove ? "taken" : "sent");
}

/** Ссылка на фото/подтверждение выполнения задания. */
export async function setProofAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const applicationId = String(formData.get("applicationId") || "");
  const proofUrl = String(formData.get("proofUrl") || "").trim().slice(0, 500);
  const taskId = String(formData.get("taskId") || "");

  const app = await prisma.taskApplication.findUnique({ where: { id: applicationId }, include: { task: true } });
  if (!app || app.studentId !== user.id) flashRedirect(`/tasks/${taskId}`, "error", "not-found");
  if (app.status !== "APPROVED") flashRedirect(`/tasks/${taskId}`, "error", "proof-not-allowed");

  if (!proofUrl) flashRedirect(`/tasks/${taskId}`, "error", "proof-required");
  if (!/^https?:\/\/.+/i.test(proofUrl)) flashRedirect(`/tasks/${taskId}`, "error", "proof-bad-url");

  await prisma.taskApplication.update({
    where: { id: applicationId },
    data: { proofUrl, proofAt: new Date() },
  });

  await prisma.taskMessage.create({
    data: { applicationId, authorId: user.id, text: `Прикрепил подтверждение: ${proofUrl}` },
  });

  publishApplicationStatus({ applicationId, taskId, status: "APPROVED", studentId: user.id });
  revalidatePath(`/tasks/${taskId}`);
  flashRedirect(`/tasks/${taskId}`, "ok", "proof");
}

export async function withdrawAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const applicationId = String(formData.get("applicationId") || "");

  const app = await prisma.taskApplication.findUnique({ where: { id: applicationId } });
  if (!app || app.studentId !== user.id || app.status !== "PENDING") flashRedirect(`/tasks`, "error", "cannot-withdraw");

  await prisma.taskApplication.update({
    where: { id: applicationId },
    data: { status: "WITHDRAWN", decidedAt: new Date(), decidedById: user.id },
  });
  publishApplicationStatus({ applicationId, taskId: app.taskId, status: "WITHDRAWN", studentId: app.studentId });
  revalidatePath(`/tasks/${app.taskId}`);
  flashRedirect(`/tasks/${app.taskId}`, "ok", "withdrawn");
}


/** Загружает фото-подтверждение выполнения и сохраняет ссылку на файл. */
export async function uploadProofAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const applicationId = String(formData.get("applicationId") || "");
  const app = await prisma.taskApplication.findUnique({ where: { id: applicationId }, include: { task: true } });
  if (!app || app.studentId !== user.id) flashRedirect(`/tasks`, "error", "not-found");
  if (app.status !== "APPROVED" && app.status !== "SUBMITTED") flashRedirect(`/tasks/${app.taskId}`, "error", "not-ready");

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) flashRedirect(`/applications/${applicationId}`, "error", "proof-needed");

  const proofUrl = await saveProofImage(file);
  if (!proofUrl) flashRedirect(`/tasks/${app.taskId}`, "error", "proof-bad-url");

  await prisma.taskApplication.update({
    where: { id: applicationId },
    data: { proofUrl, proofAt: new Date() },
  });

  revalidatePath(`/tasks/${app.taskId}`);
  flashRedirect(`/tasks/${app.taskId}`, "ok", "proof");
}
export async function sendMessageAction(_prev: ChatState, formData: FormData): Promise<ChatState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Нужно войти в систему." };
  if (!rateLimit(`chat-task:${user.id}`, 30, 60_000).ok) {
    return { error: "Слишком много сообщений — подождите минуту." };
  }

  const applicationId = String(formData.get("applicationId") || "");
  const text = String(formData.get("text") || "").trim().slice(0, 1000);
  if (!text) return { error: "Напишите сообщение." };

  const app = await prisma.taskApplication.findUnique({
    where: { id: applicationId },
    include: { task: true },
  });
  if (!app) return { error: "Отклик не найден." };

  const isOwner = app.studentId === user.id;
  const isManager = canManageTasks(user.role);
  if (!isOwner && !isManager) return { error: "Нет доступа к этому чату." };
  if (app.status === "COMPLETED" || app.status === "WITHDRAWN") {
    return { error: "Переписка по этому отклику закрыта." };
  }

  await prisma.taskMessage.create({ data: { applicationId, authorId: user.id, text } });

  // живое обновление чата у обеих сторон
  publishApplicationMessage({
    applicationId,
    taskId: app.taskId,
    studentId: app.studentId,
    fromStaff: isManager && !isOwner,
  });

  // уведомление получателю — одно на переписку по заданию, а не на каждое сообщение
  // ученику — страница задания с чатом, сотруднику — страница отклика с чатом
  const studentLink = `/tasks/${app.taskId}#chat`;
  const staffLink = `/applications/${applicationId}#chat`;
  const preview = `${user.fullName}: ${text.slice(0, 120)}`;
  if (isOwner) {
    const staffUsers = await prisma.user.findMany({
      where: { role: { in: ["CURATOR", "ADMIN"] }, status: "ACTIVE" },
      select: { id: true },
    });
    await Promise.all(staffUsers.map((staff) => notifyTaskChat(staff.id, preview, staffLink)));
  } else {
    await notifyTaskChat(app.studentId, preview, studentLink);
  }

  revalidatePath(`/tasks/${app.taskId}`);
  revalidatePath(`/applications/${applicationId}`);
  return { ok: true };
}

export async function decideApplicationAction(formData: FormData) {
  const user = await manager();
  const applicationId = String(formData.get("applicationId") || "");
  const decision = String(formData.get("decision") || "");
  const note = String(formData.get("note") || "").trim().slice(0, 500) || null;

  const app = await prisma.taskApplication.findUnique({
    where: { id: applicationId },
    include: { task: { include: { applications: true } }, student: true },
  });
  if (!app) flashRedirect(`/tasks`, "error", "not-found");
  if (app.status !== "PENDING") flashRedirect(`/applications/${applicationId}`, "error", "already-decided");

  if (decision === "reject") {
    await prisma.taskApplication.update({
      where: { id: applicationId },
      data: { status: "REJECTED", note, decidedAt: new Date(), decidedById: user.id },
    });
    await prisma.auditLog.create({
      data: { actorId: user.id, action: "TASK_APPLICATION_REJECTED", entity: "TaskApplication", entityId: applicationId },
    });
    publishApplicationStatus({ applicationId, taskId: app.taskId, status: "REJECTED", studentId: app.studentId });
    revalidatePath(`/tasks/${app.taskId}`);
    revalidatePath(`/applications/${applicationId}`);
    flashRedirect(`/applications/${applicationId}`, "ok", "rejected");
  }

  const taken = app.task.applications.filter((a) => a.status === "APPROVED" || a.status === "COMPLETED").length;
  if (taken >= app.task.slots) flashRedirect(`/applications/${applicationId}`, "error", "no-slots");

  const willBeFull = taken + 1 >= app.task.slots;

  await prisma.$transaction([
    prisma.taskApplication.update({
      where: { id: applicationId },
      data: { status: "APPROVED", note, decidedAt: new Date(), decidedById: user.id },
    }),
    ...(willBeFull
      ? [prisma.task.update({ where: { id: app.taskId }, data: { status: "CLOSED" } })]
      : []),
    prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: "TASK_APPLICATION_APPROVED",
        entity: "TaskApplication",
        entityId: applicationId,
        meta: { studentId: app.studentId, taskId: app.taskId },
      },
    }),
  ]);

  // Уведомляем ученика сообщением в треде отклика
  await prisma.taskMessage.create({
    data: {
      applicationId,
      authorId: user.id,
      text: note
        ? `Вы назначены на задание. Комментарий: ${note}`
        : "Вы назначены на задание. Ждём вас — после выполнения начислим курпоинты.",
    },
  });

  publishApplicationStatus({ applicationId, taskId: app.taskId, status: "APPROVED", studentId: app.studentId });
  revalidatePath(`/tasks/${app.taskId}`);
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath(`/applications/${applicationId}`);
  flashRedirect(`/applications/${applicationId}`, "ok", "approved");
}

/** Ученик отправляет выполнение на проверку куратору. */
export async function submitForReviewAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const applicationId = String(formData.get("applicationId") || "");

  const app = await prisma.taskApplication.findUnique({ where: { id: applicationId }, include: { task: true } });
  if (!app || app.studentId !== user.id) flashRedirect(`/tasks`, "error", "not-found");
  if (app.status !== "APPROVED") flashRedirect(`/tasks/${app.taskId}`, "error", "not-ready");

  // фото приходит прямо вместе с отправкой: сохраняем его перед проверкой
  const file = formData.get("file");
  let proofUrl = app.proofUrl;
  if (file instanceof File && file.size > 0) {
    const saved = await saveProofImage(file);
    if (!saved) flashRedirect(`/tasks/${app.taskId}`, "error", "proof-bad-url");
    proofUrl = saved;
  }
  if (app.task.photoPolicy === "REQUIRED" && !proofUrl) flashRedirect(`/applications/${applicationId}`, "error", "proof-needed");

  await prisma.taskApplication.update({ where: { id: applicationId }, data: { status: "SUBMITTED", proofUrl, proofAt: new Date() } });
  await prisma.taskMessage.create({ data: { applicationId, authorId: user.id, text: "Отправил выполнение на проверку." } });
  const reviewers = await prisma.user.findMany({
    where: { role: { in: ["CURATOR", "ADMIN"] }, status: "ACTIVE" },
    select: { id: true },
  });
  await prisma.notification.createMany({
    data: reviewers.map((s) => ({
      userId: s.id,
      type: "TASK_REVIEW",
      title: "Задание ждёт проверки",
      body: `${user.fullName}: ${app.task.title}`,
      link: `/tasks/${app.taskId}`,
    })),
  });
  await Promise.all(reviewers.map((s) => publishNotifications(s.id)));

  publishApplicationStatus({ applicationId, taskId: app.taskId, status: "SUBMITTED", studentId: user.id });
  void publishCounts();
  revalidatePath(`/tasks/${app.taskId}`);
  flashRedirect(`/tasks/${app.taskId}`, "ok", "submitted");
}

export async function completeApplicationAction(formData: FormData) {
  const user = await manager();
  const applicationId = String(formData.get("applicationId") || "");
  const note = String(formData.get("note") || "").trim().slice(0, 500) || null;

  const app = await prisma.taskApplication.findUnique({
    where: { id: applicationId },
    include: { task: true, student: true },
  });
  if (!app) flashRedirect(`/tasks`, "error", "not-found");
  if (app.status === "COMPLETED") flashRedirect(`/applications/${applicationId}`, "error", "already-reviewed");
  // проверка обязательна: засчитать можно только то, что ученик отправил на проверку
  if (app.status !== "SUBMITTED") flashRedirect(`/applications/${applicationId}`, "error", "not-submitted");
  if (app.task.photoPolicy === "REQUIRED" && !app.proofUrl) {
    flashRedirect(`/applications/${applicationId}`, "error", "proof-needed");
  }

  const completedAt = new Date();
  const classSnapshot = app.student.className ?? null;
  const points = app.task.points;
  const levels = await getLevels();

  try {
    await prisma.$transaction(async (tx) => {
      await accrueForApplication(tx, {
        applicationId,
        points,
        actorId: user.id,
        levelName: levelForWith(app.student.totalEarned + points, levels).name,
        note: note ?? app.note,
        classSnapshot,
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "TASK_COMPLETED",
          entity: "TaskApplication",
          entityId: applicationId,
          meta: { points, studentId: app.studentId, classSnapshot },
        },
      });
    });
  } catch (error) {
    if (error instanceof AlreadyProcessedError) flashRedirect(`/applications/${applicationId}`, "error", "already-reviewed");
    throw error;
  }

  await prisma.taskMessage.create({
    data: {
      applicationId,
      authorId: user.id,
      text: `Задание засчитано. Начислено ${points} КП. Спасибо!`,
    },
  });

  publishApplicationStatus({ applicationId, taskId: app.taskId, status: "COMPLETED", studentId: app.studentId });
  await publishBalance(app.studentId);
  void publishCounts();
  revalidatePath(`/tasks/${app.taskId}`);
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/rating");
  flashRedirect(`/applications/${applicationId}`, "ok", "completed");
}

export async function markNoShowAction(formData: FormData) {
  const user = await manager();
  const applicationId = String(formData.get("applicationId") || "");

  const app = await prisma.taskApplication.findUnique({
    where: { id: applicationId },
    include: { task: true, student: true },
  });
  if (!app) flashRedirect(`/tasks`, "error", "not-found");
  if (app.status !== "APPROVED" && app.status !== "SUBMITTED") flashRedirect(`/applications/${applicationId}`, "error", "not-assigned");

  const penalty = Math.max(1, Math.round(app.task.points * 0.1));

  try {
    await prisma.$transaction(async (tx) => {
      const moved = await tx.taskApplication.updateMany({
        where: { id: applicationId, status: { in: ["APPROVED", "SUBMITTED"] } },
        data: { status: "NO_SHOW", penalty, penaltyAt: new Date(), decidedAt: new Date(), decidedById: user.id },
      });
      if (moved.count === 0) throw new AlreadyProcessedError("already decided");

      const { charged } = await chargePenalty(tx, {
        applicationId,
        userId: app.studentId,
        penalty,
        actorId: user.id,
        title: app.task.title,
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "TASK_NO_SHOW",
          entity: "TaskApplication",
          entityId: applicationId,
          meta: { penalty, charged, studentId: app.studentId },
        },
      });
    });
  } catch (error) {
    if (error instanceof AlreadyProcessedError) flashRedirect(`/applications/${applicationId}`, "error", "already-decided");
    throw error;
  }

  await prisma.taskMessage.create({
    data: { applicationId, authorId: user.id, text: `Отмечено, что задание не выполнено. Списано ${penalty} КП.` },
  });

  publishApplicationStatus({ applicationId, taskId: app.taskId, status: "NO_SHOW", studentId: app.studentId });
  await publishBalance(app.studentId);
  void publishCounts();
  revalidatePath(`/tasks/${app.taskId}`);
  revalidatePath("/dashboard");
  flashRedirect(`/applications/${applicationId}`, "ok", "no-show");
}

export async function cancelTaskAction(formData: FormData) {
  const user = await manager();
  const taskId = String(formData.get("taskId") || "");
  const task = await prisma.task.findUnique({ where: { id: taskId }, include: { applications: true } });
  if (!task) flashRedirect(`/tasks`, "error", "not-found");

  await prisma.$transaction([
    prisma.task.update({ where: { id: taskId }, data: { status: "CANCELLED" } }),
    prisma.taskApplication.updateMany({
      where: { taskId, status: "PENDING" },
      data: {
        status: "REJECTED",
        note: "Задание отменено администратором",
        decidedAt: new Date(),
        decidedById: user.id,
      },
    }),
    prisma.auditLog.create({
      data: { actorId: user.id, action: "TASK_CANCELLED", entity: "Task", entityId: taskId },
    }),
  ]);

  revalidatePath(`/tasks/${taskId}`);
  revalidatePath("/tasks");
  flashRedirect(`/tasks/${taskId}`, "ok", "cancelled");
}
