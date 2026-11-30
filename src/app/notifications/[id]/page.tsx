import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { publishNotifications } from "@/lib/realtime/publish";

export const dynamic = "force-dynamic";

/** Открытие уведомления: помечаем прочитанным и ведём к задаче/чату. */
export default async function NotificationOpenPage({ params }: { params: { id: string } }) {
  const user = await requireUser();

  const notification = await prisma.notification.findUnique({ where: { id: params.id } });
  if (!notification || notification.userId !== user.id) redirect("/notifications");

  if (!notification.readAt) {
    await prisma.notification.update({ where: { id: notification.id }, data: { readAt: new Date() } });
    await publishNotifications(user.id);
  }

  // только внутренние пути: иначе уведомление становится open redirect
  const link = notification.link && /^\/(?![\/])/.test(notification.link) ? notification.link : "/notifications";
  redirect(link);
}
