import "server-only";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db";

/**
 * Единая формула «сколько у человека непрочитанного».
 * Используется в AppShell, в SSE-снапшоте и в публикаторе событий,
 * чтобы цифры в трёх местах не разъезжались.
 */
export async function unreadCounts(user: { id: string; role: Role }): Promise<{ notifications: number; support: number }> {
  const [rows, support, latestThread] = await Promise.all([
    // считаем как в списке уведомлений: чат поддержки — одна строка,
    // даже если в базе накопилось несколько записей по нему
    prisma.notification.findMany({
      where: { userId: user.id, readAt: null },
      select: { id: true, type: true, link: true },
    }),
    user.role === "STUDENT"
      ? prisma.supportMessage.count({ where: { readAt: null, fromStaff: true, thread: { userId: user.id } } })
      : prisma.supportMessage.count({ where: { readAt: null, fromStaff: false } }),
    prisma.supportThread.findFirst({ where: { userId: user.id }, orderBy: { updatedAt: "desc" }, select: { id: true } }),
  ]);

  const seenSupportChats = new Set<string>();
  let notifications = 0;
  for (const row of rows) {
    if (row.type !== "SUPPORT") {
      notifications += 1;
      continue;
    }
    // старые уведомления без ?thread= ведут в тот же диалог — считаем их вместе
    const key = row.link?.match(/[?&]thread=([^&]+)/)?.[1] ?? latestThread?.id ?? "support";
    if (seenSupportChats.has(key)) continue;
    seenSupportChats.add(key);
    notifications += 1;
  }

  return { notifications, support };
}
