import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireAnyRole } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/ui";
import { formatDate, formatDateTime, formatPoints } from "@/lib/points";
import { formatClassName } from "@/lib/classes";
import { STAFF_APPLICATION_LABEL, applicationTone } from "@/lib/tasks";
import { decideApplicationAction } from "@/app/actions/tasks";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "", label: "Очередь" },
  { key: "pending", label: "Ждут решения" },
  { key: "submitted", label: "На проверке" },
  { key: "approved", label: "Назначены" },
  { key: "completed", label: "Завершены" },
] as const;

const STATUS_BY_TAB: Record<string, ("PENDING" | "APPROVED" | "SUBMITTED" | "COMPLETED" | "NO_SHOW" | "REJECTED" | "WITHDRAWN")[]> = {
  pending: ["PENDING"],
  submitted: ["SUBMITTED"],
  approved: ["APPROVED"],
  completed: ["COMPLETED"],
};

/** Разбор откликов: сотрудник видит все заявки учеников, а не свои. */
export default async function ApplicationsPage({ searchParams }: { searchParams: { status?: string } }) {
  const user = await requireAnyRole(["CURATOR", "ADMIN"]);
  const tab = TABS.some((t) => t.key === (searchParams.status || "")) ? searchParams.status || "" : "";

  const where = tab
    ? { status: { in: STATUS_BY_TAB[tab] } }
    : { status: { in: ["PENDING", "SUBMITTED", "APPROVED"] as ("PENDING" | "SUBMITTED" | "APPROVED")[] } };

  const applications = await prisma.taskApplication.findMany({
    where,
    include: { task: { include: { category: true } }, student: true },
    orderBy: [{ createdAt: "desc" }],
    take: 200,
  });

  // второй рейтинг: надёжность = выполнено / (выполнено + невыполнено)
  const studentIds = [...new Set(applications.map((a) => a.studentId))];
  const stats = studentIds.length
    ? await prisma.taskApplication.groupBy({
        by: ["studentId", "status"],
        where: { studentId: { in: studentIds }, status: { in: ["COMPLETED", "NO_SHOW"] } },
        _count: { _all: true },
      })
    : [];

  const reliability = new Map<string, { done: number; failed: number; score: number }>();
  for (const id of studentIds) reliability.set(id, { done: 0, failed: 0, score: 100 });
  for (const row of stats) {
    const entry = reliability.get(row.studentId)!;
    if (row.status === "COMPLETED") entry.done += row._count._all;
    if (row.status === "NO_SHOW") entry.failed += row._count._all;
  }
  for (const entry of reliability.values()) {
    const total = entry.done + entry.failed;
    entry.score = total === 0 ? 100 : Math.round((entry.done / total) * 100);
  }

  const pendingCount = await prisma.taskApplication.count({ where: { status: "PENDING" } });
  const submittedCount = await prisma.taskApplication.count({ where: { status: "SUBMITTED" } });

  const order = (s: string) => (s === "PENDING" ? 0 : s === "SUBMITTED" ? 1 : s === "APPROVED" ? 2 : 3);
  const sorted = [...applications].sort((a, b) => order(a.status) - order(b.status) || b.createdAt.getTime() - a.createdAt.getTime());

  return (
    <AppShell user={user} active="/applications">
      <PageHeader
        title="Разбор откликов"
        subtitle={
          pendingCount || submittedCount
            ? `Ждут решения: ${pendingCount} · на проверке: ${submittedCount}. Откройте задание, чтобы назначить или засчитать.`
            : "Все отклики учеников: назначение, проверка выполнения, история."
        }
        action={
          <Link href="/tasks" className="btn btn-ghost">
            Задания
          </Link>
        }
      />

      <div className="mb-3 flex flex-wrap gap-1">
        {TABS.map((t) => {
          const active = tab === t.key;
          const href = t.key ? `/applications?status=${t.key}` : "/applications";
          const count = t.key === "pending" ? pendingCount : t.key === "submitted" ? submittedCount : null;
          return (
            <Link
              key={t.key || "queue"}
              href={href}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition ${
                active ? "bg-brand-700 text-white" : "text-brand-600 hover:bg-brand-50"
              }`}
            >
              {t.label}
              {count ? (
                <span className={`rounded-full px-1.5 text-[11px] font-bold ${active ? "bg-white/20" : "bg-accent-500 text-white"}`}>
                  {count}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>

      {sorted.length === 0 ? (
        <EmptyState
          title="Откликов нет"
          text="Как только ученики откликнутся на задания, заявки появятся здесь."
          action={
            <Link href="/tasks" className="btn btn-primary">
              К заданиям
            </Link>
          }
        />
      ) : (
        <div className="space-y-2">
          {sorted.map((a) => {
            const rel = reliability.get(a.studentId);
            const tone = rel && rel.score >= 80 ? "badge-green" : rel && rel.score >= 50 ? "badge-amber" : "badge-red";
            return (
              <div key={a.id} className="card p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-[13px] font-semibold text-brand-900">{a.student.fullName}</span>
                      <span className="text-[11px] text-brand-400">{formatClassName(a.student.className)}</span>
                      {rel && (
                        <span className={`badge ${tone}`} title={`Выполнено: ${rel.done}, не выполнено: ${rel.failed}`}>
                          надёжность {rel.score}%
                        </span>
                      )}
                    </div>
                    <Link href={`/tasks/${a.taskId}#app-${a.id}`} className="mt-1 block truncate text-[13px] font-medium text-brand-700 hover:underline">
                      {a.task.category?.icon} {a.task.title}
                    </Link>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-brand-400">
                      <span>{formatDate(a.task.eventDate)}</span>
                      <span>· {formatPoints(a.task.points)} КП</span>
                      <span>· отклик {formatDateTime(a.createdAt)}</span>
                      {a.proofUrl && (
                        <>
                          <span>·</span>
                          <a href={a.proofUrl} target="_blank" rel="noreferrer noopener" className="font-semibold text-brand-600 underline">
                            фото
                          </a>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <span className={`badge ${applicationTone(a.status)}`}>{STAFF_APPLICATION_LABEL[a.status]}</span>

                    {a.status === "PENDING" && (
                      <>
                        <form action={decideApplicationAction}>
                          <input type="hidden" name="applicationId" value={a.id} />
                          <input type="hidden" name="decision" value="approve" />
                          <button className="btn btn-primary px-2.5 py-1 text-[11px]">Назначить</button>
                        </form>
                        <form action={decideApplicationAction}>
                          <input type="hidden" name="applicationId" value={a.id} />
                          <input type="hidden" name="decision" value="reject" />
                          <button className="btn btn-ghost px-2.5 py-1 text-[11px] text-rose-600">Отклонить</button>
                        </form>
                      </>
                    )}

                    {a.status === "SUBMITTED" && (
                      <Link href={`/tasks/${a.taskId}#app-${a.id}`} className="btn btn-accent px-2.5 py-1 text-[11px]">
                        Проверить
                      </Link>
                    )}
                    {a.status === "APPROVED" && (
                      <Link href={`/tasks/${a.taskId}#app-${a.id}`} className="btn btn-ghost px-2.5 py-1 text-[11px]">
                        Открыть
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
