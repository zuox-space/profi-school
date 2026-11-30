import "server-only";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db";

/**
 * Единая формула «сколько у человека непрочитанного».
 * Используется в AppShell, в SSE-снапшоте и в публикаторе событий,
 * чтобы цифры в трёх местах не разъезжались.
 */
export async function unreadCounts(user: { id: string; role: Role }): Promise<{ notifications: number; support: number }> {
  const [notifications, support] = await Promise.all([
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    user.role === "STUDENT"
      ? prisma.supportMessage.count({ where: { readAt: null, fromStaff: true, thread: { userId: user.id } } })
      : prisma.supportMessage.count({ where: { readAt: null, fromStaff: false } }),
  ]);

  return { notifications, support };
}
