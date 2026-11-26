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
        subtitle="Все задания, которые вы брали: как справились, что приложили и сколько курпоинтов получили."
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
            <div className="mt-2 grid gap-3 lg:grid-cols-2">
              {filtered.map((application) => {
                const earned = earnedByApplication.get(application.id) ?? application.task.points;
                const doneIn = humanGap(application.decidedAt, application.proofAt) ?? humanGap(application.createdAt, application.proofAt);
                const tone = applicationTone(application.status);
                const isCompleted = application.status === "COMPLETED";

                return (
                  <article key={application.id} className="card overflow-hidden">
                    <div className="flex items-start gap-3 p-3.5">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-lg">
                        {application.task.category?.icon || "📋"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
                          <Link href={`/tasks/${application.taskId}`} className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-brand-900 hover:underline">
                            {application.task.title}
                          </Link>
                          <span className={`badge shrink-0 ${tone}`}>
                            {isCompleted ? "Завершено" : APPLICATION_STATUS_LABEL[application.status]}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-brand-400">
                          <span>{application.task.category?.title || "Задание"}</span>
                          <span>·</span>
                          <span>событие {formatDate(application.task.eventDate)}</span>
                          {application.classSnapshot && (
                            <>
                              <span>·</span>
                              <span>класс {application.classSnapshot}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 border-t border-brand-50 px-3.5 py-2.5 text-[12px]">
                      <div>
                        <div className="text-[10.5px] uppercase tracking-wide text-brand-400">Результат</div>
                        {isCompleted ? (
                          <div className="font-bold text-accent-700">+{formatPoints(earned)} КП</div>
                        ) : application.status === "SUBMITTED" ? (
                          <div className="font-semibold text-brand-700">ждёт проверки</div>
                        ) : application.status === "APPROVED" ? (
                          <div className="font-semibold text-brand-700">назначено · {formatPoints(application.task.points)} КП</div>
                        ) : application.status === "NO_SHOW" ? (
                          <div className="font-semibold text-rose-600">
                            не выполнено{application.penalty > 0 ? ` · −${formatPoints(application.penalty)} КП` : ""}
                          </div>
                        ) : application.status === "PENDING" ? (
                          <div className="font-semibold text-amber-600">ждёт решения куратора</div>
                        ) : (
                          <div className="font-semibold text-brand-500">{APPLICATION_STATUS_LABEL[application.status]}</div>
                        )}
                      </div>
                      <div>
                        <div className="text-[10.5px] uppercase tracking-wide text-brand-400">Срок</div>
                        <div className="text-brand-700">
                          {doneIn
                            ? `сделано за ${doneIn}`
                            : application.status === "APPROVED"
                              ? "ещё не отправлено"
                              : application.status === "WITHDRAWN"
                                ? "отклик отозван"
                                : application.status === "PENDING"
                                  ? "ждёт назначения"
                                  : "—"}
                        </div>
                      </div>
                    </div>

                    {application.proofUrl && (
                      <div className="flex items-center gap-2.5 border-t border-brand-50 px-3.5 py-2.5">
                        <a href={application.proofUrl} target="_blank" rel="noreferrer noopener" className="shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={application.proofUrl}
                            alt="Подтверждение выполнения"
                            className="h-12 w-12 rounded-lg border border-brand-100 object-cover"
                          />
                        </a>
                        <div className="text-[11.5px] leading-tight text-brand-500">
                          Фото-подтверждение приложено
                          {application.proofAt && <div className="text-brand-400">{formatDate(application.proofAt)}</div>}
                        </div>
                      </div>
                    )}

                    {(application.note || application.message) && (
                      <div className="space-y-1 border-t border-brand-50 px-3.5 py-2.5 text-[12px]">
                        {application.note && (
                          <div className="text-brand-700">
                            <span className="text-brand-400">Куратор: </span>«{application.note}»
                          </div>
                        )}
                        {application.message && (
                          <div className="text-brand-500">
                            <span className="text-brand-400">Ваш комментарий: </span>«{application.message}»
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 border-t border-brand-50 px-3.5 py-2 text-[11px] text-brand-400">
                      <span>
                        {application.completedAt
                          ? `засчитано ${formatDate(application.completedAt)}`
                          : `отклик ${formatDate(application.createdAt)}`}
                        {application.decidedBy?.fullName ? ` · ${application.decidedBy.fullName}` : ""}
                      </span>
                      <Link href={`/tasks/${application.taskId}`} className="font-semibold text-brand-600 hover:underline">
                        к заданию →
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
