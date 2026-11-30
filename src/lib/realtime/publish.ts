import "server-only";
import type { ApplicationStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { publish } from "@/lib/realtime/bus";

/**
 * Смысловые публикаторы: чтобы в экшенах не собирать payload вручную
 * и не забывать, кому событие адресовано.
 */

/** Свежие цифры баланса — читаем из БД, чтобы клиент не считал сам. */
export async function publishBalance(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { balance: true, totalEarned: true, level: true },
  });
  if (!user) return;
  publish(
    "balance.updated",
    { balance: user.balance, totalEarned: user.totalEarned, level: user.level || "Новичок" },
    { userIds: [userId] },
  );
}

export function publishApplicationStatus(params: {
  applicationId: string;
  taskId: string;
  status: ApplicationStatus;
  studentId: string;
}): void {
  publish(
    "application.updated",
    params,
    { userIds: [params.studentId], staff: true },
  );
}

/** Счётчики меню: новые заявки и отклики на проверке. */
export async function publishCounts(): Promise<void> {
  const [pendingUsers, pendingVerification] = await Promise.all([
    prisma.user.count({ where: { status: "PENDING" } }),
    prisma.taskApplication.count({ where: { status: "SUBMITTED" } }),
  ]);
  publish("nav.counts", { pendingUsers, pendingVerification }, { admins: true, staff: true });
}

export function publishSupportMessage(params: { threadId: string; userId: string; fromStaff: boolean }): void {
  publish("support.message", params, { userIds: [params.userId], staff: true });
}

/** Непрочитанные уведомления и сообщения поддержки конкретного пользователя. */
export async function publishNotifications(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!user) return;

  const [notifications, support] = await Promise.all([
    prisma.notification.count({ where: { userId, readAt: null } }),
    prisma.supportMessage.count({
      where: user.role === "STUDENT"
        ? { readAt: null, fromStaff: true, thread: { userId } }
        : { readAt: null, fromStaff: false },
    }),
  ]);

  publish("notifications.updated", { notifications, support }, { userIds: [userId] });
}
