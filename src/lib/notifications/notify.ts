import "server-only";
import { prisma } from "@/lib/db";
import { publishNotifications } from "@/lib/realtime/publish";

/**
 * Уведомление пользователю. Обычная серверная функция (не server action):
 * раньше она экспортировалась из "use server"-модуля и была доступна клиенту
 * без проверки прав — можно было отправить уведомление любому пользователю.
 */
export async function notify(userId: string, type: string, title: string, body: string, link?: string): Promise<void> {
  await prisma.notification.create({ data: { userId, type, title, body, link } });
  await publishNotifications(userId);
}

/**
 * Уведомление о новом сообщении в поддержке. Одно на диалог: пока прежнее
 * уведомление не прочитано, новое сообщение обновляет его, а не плодит копии.
 */
export async function notifySupport(userId: string, title: string, body: string, link: string): Promise<void> {
  const existing = await prisma.notification.findFirst({
    where: { userId, type: "SUPPORT", readAt: null, link },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });

  if (existing) {
    await prisma.notification.update({
      where: { id: existing.id },
      data: { title, body, createdAt: new Date() },
    });
  } else {
    await prisma.notification.create({ data: { userId, type: "SUPPORT", title, body, link } });
  }

  await publishNotifications(userId);
}

/**
 * Уведомление о новом сообщении в переписке по заданию. Одно на отклик:
 * пока прежнее непрочитанное не открыли, новое сообщение обновляет его.
 */
export async function notifyTaskChat(userId: string, body: string, link: string): Promise<void> {
  const existing = await prisma.notification.findFirst({
    where: { userId, type: "TASK_MESSAGE", readAt: null, link },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });

  if (existing) {
    await prisma.notification.update({ where: { id: existing.id }, data: { body, createdAt: new Date() } });
  } else {
    await prisma.notification.create({
      data: { userId, type: "TASK_MESSAGE", title: "Новое сообщение по заданию", body, link },
    });
  }

  await publishNotifications(userId);
}
