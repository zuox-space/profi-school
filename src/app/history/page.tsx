import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { formatDateTime, formatPoints } from "@/lib/points";
import { ROLE_LABEL } from "@/lib/roles";
import { EmptyState } from "@/components/ui";

export const dynamic = "force-dynamic";

const TYPE_LABEL: Record<string, string> = {
  ACCRUAL: "Начисление за задание",
  BONUS: "Бонус",
  SPEND: "Обмен на награду",
  ADJUSTMENT: "Корректировка куратора",
  PENALTY: "Штраф за невыполнение",
};

const TYPE_ICON: Record<string, string> = {
  ACCRUAL: "✅",
  BONUS: "🎁",
  SPEND: "🛍️",
  ADJUSTMENT: "✏️",
  PENALTY: "⚠️",
};

/** История операций ученика: что начислили, кто и за что. */
export default async function HistoryPage() {
  const user = await requireUser();

  const transactions = await prisma.transaction.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const applicationIds = transactions.map((t) => t.applicationId).filter((id): id is string => Boolean(id));
  const authorIds = transactions.map((t) => t.createdById).filter((id): id is string => Boolean(id));

  const [applications, authors] = await Promise.all([
    applicationIds.length
      ? prisma.taskApplication.findMany({
          where: { id: { in: applicationIds } },
          select: { id: true, taskId: true, task: { select: { title: true, points: true } } },
        })
      : Promise.resolve([]),
    authorIds.length
      ? prisma.user.findMany({ where: { id: { in: authorIds } }, select: { id: true, fullName: true, role: true } })
      : Promise.resolve([]),
  ]);

  const appMap = new Map(applications.map((a) => [a.id, a]));
  const authorMap = new Map(authors.map((a) => [a.id, a]));

  return (
    <AppShell user={user} active="/history">
      <PageHeader
        title="История начислений"
        subtitle="Каждая операция с курпоинтами: за что начислено, кто начислил и сколько было на балансе после."
        action={
          <Link href="/my-awards" className="btn btn-ghost">
            Мои награды
          </Link>
        }
      />

      {transactions.length === 0 ? (
        <EmptyState
          title="Операций пока нет"
          text="Как только куратор засчитает первое задание, здесь появится начисление с деталями."
          action={
            <Link href="/tasks" className="btn btn-primary">
              К заданиям
            </Link>
          }
        />
      ) : (
        <div className="space-y-2">
          {transactions.map((t) => {
            const app = t.applicationId ? appMap.get(t.applicationId) : undefined;
            const author = t.createdById ? authorMap.get(t.createdById) : undefined;
            const positive = t.amount >= 0;

            return (
              <details key={t.id} className="card group overflow-hidden">
                <summary className="flex cursor-pointer list-none items-center gap-3 p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-base">
                    {TYPE_ICON[t.type] || "•"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold text-brand-900">
                      {app?.task.title || TYPE_LABEL[t.type] || "Операция"}
                    </div>
                    <div className="truncate text-xs text-brand-400">
                      {TYPE_LABEL[t.type] || t.type} · {formatDateTime(t.createdAt)}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className={`text-[13px] font-bold ${positive ? "text-accent-700" : "text-rose-600"}`}>
                      {positive ? "+" : ""}
                      {formatPoints(t.amount)} КП
                    </div>
                    <div className="text-[11px] text-brand-400">на балансе {formatPoints(t.balanceAfter)}</div>
                  </div>
                  <span className="shrink-0 text-brand-300 transition group-open:rotate-90">›</span>
                </summary>

                <div className="border-t border-brand-50 bg-brand-50/40 px-3 py-2.5 text-[12.5px] text-brand-600">
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    <div>
                      <span className="text-brand-400">За что: </span>
                      {app?.task.title ? `${app.task.title} (${formatPoints(app.task.points)} КП)` : t.comment || TYPE_LABEL[t.type] || "—"}
                    </div>
                    <div>
                      <span className="text-brand-400">Кто начислил: </span>
                      {author ? `${author.fullName} · ${ROLE_LABEL[author.role]}` : "система"}
                    </div>
                    <div>
                      <span className="text-brand-400">Дата: </span>
                      {formatDateTime(t.createdAt)}
                    </div>
                    <div>
                      <span className="text-brand-400">Баланс после операции: </span>
                      {formatPoints(t.balanceAfter)} КП
                    </div>
                  </div>
                  {t.comment && <div className="mt-1.5 text-brand-500">«{t.comment}»</div>}
                  {app && (
                    <Link href={`/tasks/${app.taskId}`} className="mt-1.5 inline-block text-xs font-semibold text-brand-700 underline">
                      Открыть задание
                    </Link>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
