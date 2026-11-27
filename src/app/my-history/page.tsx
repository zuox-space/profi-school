import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { isStaff } from "@/lib/roles";
import { AppShell, PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/ui";
import { formatDate, formatPoints } from "@/lib/points";
import { APPLICATION_STATUS_LABEL, applicationTone } from "@/lib/tasks";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "all", label: "Все" },
  { key: "completed", label: "Завершено" },
  { key: "review", label: "На проверке" },
  { key: "failed", label: "Не выполнено" },
] as const;

/** «Сделал за 2 дня» — компактная человеческая длительность между датами. */
function humanGap(from: Date | null, to: Date | null): string | null {
  if (!from || !to) return null;
  const ms = to.getTime() - from.getTime();
  if (ms < 0) return null;
  const minutes = Math.round(ms / 60000);
  if (minutes < 60) return `${minutes} мин`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ч`;
  const days = Math.round(hours / 24);
  if (days < 31) return `${days} дн`;
  const months = Math.round(days / 30);
  return `${months} мес`;
}

/** История выполнения заданий ученика: что делал, как справился и сколько получил. */
export default async function MyHistoryPage({
  searchParams,
}: {
  searchParams: { tab?: string };
}) {
  const user = await requireUser();
  if (isStaff(user.role)) redirect("/applications");

  const tab = TABS.some((t) => t.key === searchParams.tab) ? (searchParams.tab as string) : "all";

  const applications = await prisma.taskApplication.findMany({
    where: { studentId: user.id },
    include: {
      task: { include: { category: true } },
      decidedBy: { select: { fullName: true } },
    },
    orderBy: [{ completedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
  });

  const accruals = await prisma.transaction.findMany({
    where: { userId: user.id, type: "ACCRUAL", applicationId: { not: null } },
    select: { applicationId: true, amount: true },
  });
  const earnedByApplication = new Map<string, number>();
  for (const accrual of accruals) {
    if (!accrual.applicationId) continue;
    earnedByApplication.set(
      accrual.applicationId,
      (earnedByApplication.get(accrual.applicationId) ?? 0) + accrual.amount,
    );
  }

  const completed = applications.filter((a) => a.status === "COMPLETED");
  const onReview = applications.filter((a) => a.status === "SUBMITTED");
  const failed = applications.filter((a) => a.status === "NO_SHOW" || a.status === "REJECTED");
  const withProof = applications.filter((a) => Boolean(a.proofAt));

  const awardedFor = (app: { id: string; task: { points: number } }) => earnedByApplication.get(app.id) ?? app.task.points;
  const earnedTotal = completed.reduce((sum, a) => sum + awardedFor(a), 0);
  const average = completed.length > 0 ? Math.round(earnedTotal / completed.length) : 0;
  const successRate = withProof.length > 0 ? Math.round((completed.filter((a) => a.proofAt).length / withProof.length) * 100) : null;

  const filtered = applications.filter((a) => {
    if (tab === "completed") return a.status === "COMPLETED";
    if (tab === "review") return a.status === "SUBMITTED";
    if (tab === "failed") return a.status === "NO_SHOW" || a.status === "REJECTED";
    return true;
  });

  const counts: Record<string, number> = {
    all: applications.length,
    completed: completed.length,
    review: onReview.length,
    failed: failed.length,
  };

  return (
    <AppShell user={user} active="/my-history">
      <PageHeader
        title="История выполнения"
        subtitle="Коротко: дата и сколько начислено или списано. Полные детали — на странице задания."
        action={
          <Link href="/tasks" className="btn btn-ghost">
            К заданиям
          </Link>
        }
      />

      {applications.length === 0 ? (
        <EmptyState
          title="Здесь пока пусто"
          text="Откликнитесь на первое задание — как только куратор его засчитает, здесь появится карточка с результатом."
          action={
            <Link href="/tasks" className="btn btn-primary">
              Выбрать задание
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="card p-3">
              <div className="text-[11px] leading-tight text-brand-400">Завершено заданий</div>
              <div className="mt-0.5 text-lg font-bold text-brand-900">{completed.length}</div>
            </div>
            <div className="card p-3">
              <div className="text-[11px] leading-tight text-brand-400">Заработано</div>
              <div className="mt-0.5 text-lg font-bold text-accent-700">{formatPoints(earnedTotal)} КП</div>
            </div>
            <div className="card p-3">
              <div className="text-[11px] leading-tight text-brand-400">В среднем за задание</div>
              <div className="mt-0.5 text-lg font-bold text-brand-900">{completed.length > 0 ? `${formatPoints(average)} КП` : "—"}</div>
            </div>
            <div className="card p-3">
              <div className="text-[11px] leading-tight text-brand-400">Засчитано из отправленных</div>
              <div className="mt-0.5 text-lg font-bold text-brand-900">{successRate === null ? "—" : `${successRate}%`}</div>
            </div>
          </div>

          <div className="scroll-hidden mt-3 -mx-4 flex flex-nowrap items-center gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            {TABS.map((item) => {
              const active = tab === item.key;
              return (
                <Link
                  key={item.key}
                  href={item.key === "all" ? "/my-history" : `/my-history?tab=${item.key}`}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition ${
                    active ? "bg-brand-700 text-white" : "text-brand-600 hover:bg-brand-50"
                  }`}
                >
                  {item.label}
                  <span className={`rounded-full px-1.5 text-[11px] font-bold ${active ? "bg-white/20" : "bg-brand-100 text-brand-700"}`}>
                    {counts[item.key] ?? 0}
                  </span>
                </Link>
              );
            })}
          </div>

          {filtered.length === 0 ? (
            <EmptyState title="Ничего нет в этой вкладке" text="Выберите другой фильтр — остальные задания остались в истории." />
          ) : (
            <div className="mt-2 space-y-1.5">
              {filtered.map((application) => {
                const awarded = earnedByApplication.get(application.id) ?? application.task.points;
                const isCompleted = application.status === "COMPLETED";
                const isPenalty = application.status === "NO_SHOW";
                const date = application.completedAt ?? application.proofAt ?? application.createdAt;

                return (
                  <Link
                    key={application.id}
                    href={`/tasks/${application.taskId}`}
                    className="card flex items-center gap-3 px-3.5 py-2.5 transition hover:border-brand-300 hover:bg-brand-50/40"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="line-clamp-2 text-[13px] font-semibold leading-snug text-brand-900 sm:truncate">{application.task.title}</div>
                      <div className="text-[11px] text-brand-400">
                        {formatDate(date)}
                        {application.status !== "COMPLETED" ? ` · ${APPLICATION_STATUS_LABEL[application.status]}` : ""}
                      </div>
                    </div>

                    <div
                      className={`shrink-0 text-[13px] font-bold ${
                        isCompleted ? "text-accent-700" : isPenalty ? "text-rose-600" : "text-brand-400"
                      }`}
                    >
                      {isCompleted ? `+${formatPoints(awarded)} КП` : isPenalty ? `−${formatPoints(application.penalty)} КП` : "—"}
                    </div>

                    <span className="shrink-0 text-[12px] font-semibold text-brand-600">
                      <span className="hidden sm:inline">к задаче →</span>
                      <span className="sm:hidden" aria-label="Перейти к заданию">→</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
