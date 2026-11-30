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
