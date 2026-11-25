import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { formatDateTime } from "@/lib/points";
import { markNotificationsReadAction } from "@/app/actions/social";

export const dynamic = "force-dynamic";

const TITLE: Record<string, string> = {
  TASK_ASSIGNED: "Вас назначили на задание",
  TASK_MESSAGE: "Новое сообщение по заданию",
  SUPPORT: "Ответ поддержки",
};

export default async function NotificationsPage({ searchParams }: { searchParams: { tab?: string } }) {
  const user = await requireUser();
  const tab = searchParams.tab === "read" ? "read" : "unread";

  const [items, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: user.id, ...(tab === "unread" ? { readAt: null } : { readAt: { not: null } }) },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);


  return (
    <AppShell user={user} active="/notifications">
      <PageHeader
        title="Уведомления"
        subtitle={unread > 0 ? `Непрочитанных: ${unread}. Нажмите на уведомление, чтобы перейти к заданию.` : "Все уведомления прочитаны."}
        action={
          unread > 0 ? (
            <form action={markNotificationsReadAction}>
              <button className="btn btn-ghost">Прочитать все</button>
            </form>
          ) : null
        }
      />

      <div className="mb-3 flex gap-1 border-b border-brand-100 pb-2">
        <Link href="/notifications" className={`rounded-lg px-3 py-1.5 text-[13px] font-medium ${tab === "unread" ? "bg-brand-700 text-white" : "text-brand-600 hover:bg-brand-50"}`}>
          Непрочитанные {unread > 0 ? `· ${unread}` : ""}
        </Link>
        <Link href="/notifications?tab=read" className={`rounded-lg px-3 py-1.5 text-[13px] font-medium ${tab === "read" ? "bg-brand-700 text-white" : "text-brand-600 hover:bg-brand-50"}`}>
          Прочитанные
        </Link>
      </div>

      <div className="card divide-y divide-brand-50">
        {items.length === 0 && <div className="px-4 py-6 text-[13px] text-brand-400">Здесь пока пусто.</div>}
        {items.map((n) => (
          <div key={n.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
            <span className="text-lg">{n.type === "SUPPORT" ? "💬" : n.type === "TASK_ASSIGNED" ? "✅" : "🔔"}</span>
            <div className="min-w-0 flex-1">
              <div className={`text-[13px] ${n.readAt ? "text-brand-600" : "font-semibold text-brand-900"}`}>{n.title || TITLE[n.type] || "Уведомление"}</div>
              <div className="text-xs text-brand-500">{n.body}</div>
              <div className="mt-0.5 text-[11px] text-brand-400">{formatDateTime(n.createdAt)}</div>
            </div>
            <div className="flex gap-2">
              {n.link && (
                <Link href={`/notifications/${n.id}`} className="tap text-xs font-semibold text-brand-600 hover:underline">
                  открыть
                </Link>
              )}
              {!n.readAt && (
                <form action={markNotificationsReadAction}>
                  <input type="hidden" name="id" value={n.id} />
                  <button className="tap text-xs text-brand-400 hover:text-brand-700">прочитано</button>
                </form>
              )}
            </div>
          </div>
        ))}
      </div>

    </AppShell>
  );
}
