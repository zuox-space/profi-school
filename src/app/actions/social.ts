"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { publishNotifications, publishSupportMessage } from "@/lib/realtime/publish";
import { notify } from "@/lib/notifications/notify";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { isStaff } from "@/lib/roles";
import { rateLimit } from "@/lib/rate-limit";

export async function markNotificationsReadAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") || "");
  const updated = await prisma.notification.updateMany({
    where: id ? { id, userId: user.id } : { userId: user.id, readAt: null },
    data: { readAt: new Date() },
  });
  // без revalidatePath: бейдж обновляется по SSE, а страница не должна мигать
  if (updated.count > 0) await publishNotifications(user.id);
}

/** Все уведомления прочитаны (тихо вызывается при открытии списка). */
export async function markAllNotificationsReadAction(): Promise<void> {
  const user = await requireUser();
  const cleared = await prisma.notification.updateMany({
    where: { userId: user.id, readAt: null },
    data: { readAt: new Date() },
  });
  if (cleared.count > 0) await publishNotifications(user.id);
}

/** Открыть обращение в поддержку (создаётся при первом сообщении). */
async function threadFor(userId: string) {
  const existing = await prisma.supportThread.findFirst({ where: { userId }, orderBy: { updatedAt: "desc" } });
  if (existing) return existing;
  return prisma.supportThread.create({ data: { userId } });
}

export type ChatState = { error?: string; ok?: boolean };

export async function sendSupportMessageAction(_prev: ChatState, formData: FormData): Promise<ChatState> {
  const user = await requireUser();
  if (!rateLimit(`chat-support:${user.id}`, 30, 60_000).ok) {
    return { error: "Слишком много сообщений — подождите минуту." };
  }
  const text = String(formData.get("text") || "").trim().slice(0, 1000);
  if (!text) return { error: "Напишите сообщение." };

  const staff = isStaff(user.role);
  const threadId = String(formData.get("threadId") || "");
  const thread = staff && threadId
    ? await prisma.supportThread.findUnique({ where: { id: threadId } })
    : await threadFor(user.id);

  if (!thread) return { error: "Диалог не найден — обновите страницу." };

  await prisma.supportMessage.create({
    // сообщение всегда непрочитанное: прочитанным его делает получатель
    data: { threadId: thread.id, authorId: user.id, text, fromStaff: staff, readAt: null },
  });
  await prisma.supportThread.update({ where: { id: thread.id }, data: { updatedAt: new Date() } });

  if (staff) {
    await notify(thread.userId, "SUPPORT", "Ответ поддержки", text.slice(0, 140), `/support?thread=${thread.id}`);
  } else {
    const staffUsers = await prisma.user.findMany({
      where: { role: { in: ["CURATOR", "ADMIN"] }, status: "ACTIVE" },
      select: { id: true },
    });
    if (staffUsers.length > 0) {
      await prisma.notification.createMany({
        data: staffUsers.map((s) => ({
          userId: s.id,
          type: "SUPPORT",
          title: "Новое сообщение в поддержку",
          body: `${user.fullName}: ${text.slice(0, 120)}`,
          link: `/support?thread=${thread.id}`,
        })),
      });
      await Promise.all(staffUsers.map((s) => publishNotifications(s.id)));
    }
  }

  publishSupportMessage({ threadId: thread.id, userId: thread.userId, fromStaff: staff });
  revalidatePath("/support");
  return { ok: true };
}

/**
 * Пометить входящие прочитанными. Вызывается клиентским AutoRead после открытия
 * страницы (не в рендере — иначе срабатывало бы на префетче ссылки).
 */
export async function markSupportReadAction(threadId?: string): Promise<void> {
  const user = await requireUser();
  const staff = isStaff(user.role);

  if (threadId) {
    const thread = await prisma.supportThread.findUnique({ where: { id: threadId }, select: { userId: true } });
    // чужой диалог открывать/помечать нельзя
    if (!thread || (!staff && thread.userId !== user.id)) return;
  }

  const marked = await prisma.supportMessage.updateMany({
    where: staff
      ? { fromStaff: false, readAt: null, ...(threadId ? { threadId } : {}) }
      : { fromStaff: true, readAt: null, thread: { userId: user.id } },
    data: { readAt: new Date() },
  });

  // «ответ поддержки» и само сообщение — одно событие для человека: гасим уведомление тоже
  const cleared = await prisma.notification.updateMany({
    where: staff
      ? { userId: user.id, type: "SUPPORT", readAt: null, ...(threadId ? { link: { contains: threadId } } : {}) }
      : { userId: user.id, type: "SUPPORT", readAt: null },
    data: { readAt: new Date() },
  });

  if (marked.count > 0 || cleared.count > 0) await publishNotifications(user.id);
}
