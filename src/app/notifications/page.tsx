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
      />

      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1">
          <Link
            href="/notifications"
            className={`rounded-lg px-2.5 py-1 text-[12.5px] font-medium ${tab === "unread" ? "bg-brand-700 text-white" : "text-brand-600 hover:bg-brand-50"}`}
          >
            Непрочитанные{unread > 0 ? ` · ${unread}` : ""}
          </Link>
          <Link
            href="/notifications?tab=read"
            className={`rounded-lg px-2.5 py-1 text-[12.5px] font-medium ${tab === "read" ? "bg-brand-700 text-white" : "text-brand-600 hover:bg-brand-50"}`}
          >
            Прочитанные
          </Link>
        </div>
        {unread > 0 && (
          <form action={markNotificationsReadAction}>
            <button className="tap rounded-lg border border-brand-200 px-2.5 py-1 text-[12px] font-semibold text-brand-700 hover:bg-brand-50">
              Прочитать все
            </button>
          </form>
        )}
      </div>

      <div className="card divide-y divide-brand-50">
        {items.length === 0 && <div className="px-4 py-6 text-[13px] text-brand-400">Здесь пока пусто.</div>}
        {items.map((n) => (
          <div key={n.id} className="flex flex-wrap items-start gap-2.5 px-3.5 py-2.5">
            <span className="text-base leading-5">{n.type === "SUPPORT" ? "💬" : n.type === "TASK_ASSIGNED" ? "✅" : "🔔"}</span>
            <div className="min-w-0 flex-1">
              <div className={`text-[13px] ${n.readAt ? "text-brand-600" : "font-semibold text-brand-900"}`}>{n.title || TITLE[n.type] || "Уведомление"}</div>
              <div className="line-clamp-2 text-[12px] leading-snug text-brand-500">{n.body}</div>
              <div className="text-[11px] text-brand-400">{formatDateTime(n.createdAt)}</div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1 text-[11px] leading-none">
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
