import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { formatDateTime } from "@/lib/points";
import { markNotificationsReadAction } from "@/app/actions/social";
import { AutoReadNotifications } from "@/components/realtime/AutoReadNotifications";

export const dynamic = "force-dynamic";

const TITLE: Record<string, string> = {
  TASK_ASSIGNED: "Вас назначили на задание",
  TASK_MESSAGE: "Новое сообщение по заданию",
  SUPPORT: "Ответ поддержки",
};

type NotificationRow = {
  key: string;
  id: string;
  type: string;
  title: string | null;
  body: string;
  link: string | null;
  createdAt: Date;
  readAt: Date | null;
  count: number;
};

/** Уведомления поддержки из одного диалога показываем одной строкой. */
function groupNotifications(
  items: { id: string; type: string; title: string | null; body: string; link: string | null; createdAt: Date; readAt: Date | null }[],
  fallbackThreadId: string | null,
): NotificationRow[] {
  // ссылки бывают двух видов: /support?thread=ID и старые /support — оба ведут в один диалог
  const threadKeyOf = (link: string | null): string | null => {
    if (!link) return null;
    const matched = link.match(/[?&]thread=([^&]+)/);
    if (matched) return matched[1];
    return link.startsWith("/support") ? fallbackThreadId ?? "support" : null;
  };
  const rows: NotificationRow[] = [];
  const byThread = new Map<string, NotificationRow>();

  for (const n of items) {
    const threadKey = n.type === "SUPPORT" ? threadKeyOf(n.link) : null;
    if (n.type !== "SUPPORT" || !threadKey) {
      rows.push({ key: n.id, id: n.id, type: n.type, title: n.title, body: n.body, link: n.link, createdAt: n.createdAt, readAt: n.readAt, count: 1 });
      continue;
    }

    const existing = byThread.get(threadKey);
    if (existing) {
      // items уже отсортированы по убыванию даты — первое сообщение самое свежее
      existing.count += 1;
      if (!n.readAt && existing.readAt) existing.readAt = null;
      continue;
    }

    const row: NotificationRow = { key: threadKey, id: n.id, type: n.type, title: n.title, body: n.body, link: n.link, createdAt: n.createdAt, readAt: n.readAt, count: 1 };
    byThread.set(threadKey, row);
    rows.push(row);
  }

  return rows;
}

export default async function NotificationsPage() {
  const user = await requireUser();

  const [items, unread, latestThread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    prisma.supportThread.findFirst({ where: { userId: user.id }, orderBy: { updatedAt: "desc" }, select: { id: true } }),
  ]);

  const rows = groupNotifications(items, latestThread?.id ?? null);
  // считаем непрочитанные по строкам, а не по записям: чат — это одно уведомление
  const unreadRows = rows.filter((r) => !r.readAt).length;

  return (
    <AppShell user={user} active="/notifications">
      {/* отметка о прочтении ставится после монтирования, а не в рендере:
          иначе она срабатывала на префетче ссылки и гасила бейджи «сами по себе» */}
      <AutoReadNotifications />
      <PageHeader
        title="Уведомления"
        subtitle={
          unreadRows > 0
            ? `Новых: ${unreadRows}. Отмечены прочитанными.`
            : "Все уведомления прочитаны."
        }
      />

      <div className="card divide-y divide-brand-50">
        {rows.length === 0 && <div className="px-4 py-6 text-[13px] text-brand-400">Здесь пока пусто.</div>}
        {rows.map((n) => (
          <div key={n.id} className="flex flex-wrap items-start gap-2.5 px-3.5 py-2.5">
            <span className="text-base leading-5">{n.type === "SUPPORT" ? "💬" : n.type === "TASK_ASSIGNED" ? "✅" : "🔔"}</span>
            <div className="min-w-0 flex-1">
              <div className={`flex flex-wrap items-center gap-1.5 text-[13px] ${n.readAt ? "text-brand-600" : "font-semibold text-brand-900"}`}>
                <span>{n.title || TITLE[n.type] || "Уведомление"}</span>
                {n.count > 1 && (
                  <span className="rounded-full bg-brand-100 px-1.5 text-[10.5px] font-semibold leading-4 text-brand-700">
                    {n.count} сообщ.
                  </span>
                )}
              </div>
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
