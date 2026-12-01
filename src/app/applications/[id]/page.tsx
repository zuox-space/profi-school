import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAnyRole } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { Icon } from "@/components/Icon";
import { ApplicationThread } from "@/components/ApplicationThread";
import { PageRealtime } from "@/components/realtime/PageRealtime";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { formatDate, formatDateTime, formatPoints } from "@/lib/points";
import { formatClassName } from "@/lib/classes";
import { APPLICATION_STATUS_HINT, STAFF_APPLICATION_LABEL, applicationTone } from "@/lib/tasks";
import { completeApplicationAction, decideApplicationAction, markNoShowAction } from "@/app/actions/tasks";

export const dynamic = "force-dynamic";

/** Один отклик: данные ученика, подтверждение, чат и кнопки проверки. */
export default async function ApplicationPage({ params }: { params: { id: string } }) {
  const user = await requireAnyRole(["CURATOR", "ADMIN"]);

  const application = await prisma.taskApplication.findUnique({
    where: { id: params.id },
    include: {
      task: { include: { category: true } },
      student: true,
      decidedBy: true,
      messages: { include: { author: true }, orderBy: { createdAt: "asc" }, take: 200 },
    },
  });
  if (!application) notFound();

  // надёжность ученика: выполнено / (выполнено + не выполнено)
  const [done, failed] = await Promise.all([
    prisma.taskApplication.count({ where: { studentId: application.studentId, status: "COMPLETED" } }),
    prisma.taskApplication.count({ where: { studentId: application.studentId, status: "NO_SHOW" } }),
  ]);
  const total = done + failed;
  const score = total === 0 ? 100 : Math.round((done / total) * 100);
  const reliabilityTone = score >= 80 ? "badge-green" : score >= 50 ? "badge-amber" : "badge-red";

  const applied = await prisma.taskApplication.count({ where: { studentId: application.studentId } });

  return (
    <AppShell user={user} active="/applications">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Link href="/applications" className="text-sm font-medium text-brand-500 hover:text-brand-700">
          ← Все отклики
        </Link>
        <Link href={`/tasks/${application.taskId}`} className="ml-auto btn btn-ghost px-3 py-1.5 text-[13px]">
          Задание
        </Link>
      </div>

      <PageHeader
        title="Отклик на задание"
        subtitle={`${application.student.fullName} · ${formatClassName(application.student.className)} · отклик ${formatDateTime(application.createdAt)}`}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* слева: задание, ученик, подтверждение */}
        <div className="min-w-0 space-y-4">
          <section className="card card-pad">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`badge ${applicationTone(application.status)}`}>{STAFF_APPLICATION_LABEL[application.status]}</span>
              <span className="text-[11px] text-brand-400">{APPLICATION_STATUS_HINT[application.status]}</span>
            </div>

            <Link href={`/tasks/${application.taskId}`} className="mt-2 block text-base font-semibold text-brand-900 hover:underline">
              {application.task.category?.icon} {application.task.title}
            </Link>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[12px] text-brand-400">
              <span>{formatDate(application.task.eventDate)}</span>
              <span>· {formatPoints(application.task.points)} КП</span>
              <span>· {application.task.location || "школа"}</span>
            </div>

            {application.message && (
              <p className="mt-3 rounded-xl bg-brand-50 px-3 py-2 text-[13px] text-brand-700">{application.message}</p>
            )}

            <div className="mt-3 rounded-xl border border-brand-100 p-3">
              <div className="text-[12px] font-semibold text-brand-900">Подтверждение выполнения</div>
              {application.proofUrl ? (
                <a href={application.proofUrl} target="_blank" rel="noreferrer noopener" className="mt-2 block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={application.proofUrl}
                    alt="Подтверждение выполнения"
                    className="max-h-64 w-auto rounded-lg border border-brand-100 object-contain"
                  />
                  <span className="mt-1 inline-block text-[11px] font-semibold text-brand-600 underline">открыть в полном размере</span>
                </a>
              ) : (
                <p className="mt-1 text-[11px] text-brand-400">
                  {application.task.photoPolicy === "REQUIRED" ? "Фото обязательно, но ещё не приложено" : "Фото не приложено"}
                </p>
              )}
            </div>
          </section>

          <section className="card card-pad">
            <div className="text-[12px] font-semibold text-brand-900">Ученик</div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-medium text-brand-900">{application.student.fullName}</span>
              <span className="text-[11px] text-brand-400">{formatClassName(application.student.className)}</span>
              <span className={`badge ${reliabilityTone}`} title={`Выполнено: ${done}, не выполнено: ${failed}`}>
                надёжность {score}%
              </span>
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[12px]">
              <dt className="text-brand-500">Курпоинты</dt>
              <dd className="text-right font-medium text-brand-900">{formatPoints(application.student.balance)} КП</dd>
              <dt className="text-brand-500">Заработано всего</dt>
              <dd className="text-right font-medium text-brand-900">{formatPoints(application.student.totalEarned)} КП</dd>
              <dt className="text-brand-500">Откликов</dt>
              <dd className="text-right font-medium text-brand-900">{applied}</dd>
              <dt className="text-brand-500">Уровень</dt>
              <dd className="text-right font-medium text-brand-900">{application.student.level}</dd>
            </dl>
          </section>
        </div>

        {/* справа: действия и чат */}
        <div className="min-w-0 space-y-4">
          <section className="card card-pad">
            <div className="text-[12px] font-semibold text-brand-900">Решение</div>

            {application.status === "PENDING" && (
              <div className="mt-2 space-y-2">
                <form action={decideApplicationAction} className="space-y-2">
                  <input type="hidden" name="applicationId" value={application.id} />
                  <input type="hidden" name="decision" value="approve" />
                  <input name="note" className="input py-1.5 text-[13px]" placeholder="Комментарий для ученика (необязательно)" />
                  <button className="btn btn-primary w-full py-2 text-[13px]">Назначить исполнителем</button>
                </form>
                <form action={decideApplicationAction}>
                  <input type="hidden" name="applicationId" value={application.id} />
                  <input type="hidden" name="decision" value="reject" />
                  <button className="btn btn-ghost w-full py-2 text-[13px] text-rose-600">Отклонить отклик</button>
                </form>
              </div>
            )}

            {application.status === "APPROVED" && (
              <div className="mt-2 space-y-2">
                <div className="rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900">
                  Ждём выполнение: засчитать можно после того, как ученик отправит фото на проверку.
                </div>
                <form action={markNoShowAction}>
                  <input type="hidden" name="applicationId" value={application.id} />
                  <ConfirmSubmit
                    className="btn btn-ghost w-full py-2 text-[13px] text-rose-600"
                    title="Отметить невыполнение?"
                    text={`С ученика спишется 10% от суммы задания (${formatPoints(Math.max(1, Math.round(application.task.points * 0.1)))} КП).`}
                    confirmLabel="Да, не выполнил"
                >
                    Не выполнил · −10%
                  </ConfirmSubmit>
                </form>
              </div>
            )}

            {application.status === "SUBMITTED" && (
              <div className="mt-2 space-y-2">
                <form action={completeApplicationAction} className="space-y-2">
                  <input type="hidden" name="applicationId" value={application.id} />
                  <input name="note" className="input py-1.5 text-[13px]" placeholder="Комментарий (необязательно)" />
                  <button className="btn btn-accent w-full py-2 text-[13px]">
                    Засчитать · +{formatPoints(application.task.points)} КП
                  </button>
                </form>
                <form action={markNoShowAction}>
                  <input type="hidden" name="applicationId" value={application.id} />
                  <ConfirmSubmit
                    className="btn btn-ghost w-full py-2 text-[13px] text-rose-600"
                    title="Отметить невыполнение?"
                    text={`Списать 10% от суммы задания (${formatPoints(Math.max(1, Math.round(application.task.points * 0.1)))} КП) и закрыть отклик.`}
                    confirmLabel="Да, не выполнил"
                >
                    Не выполнил · −10%
                  </ConfirmSubmit>
                </form>
              </div>
            )}

            {application.status === "COMPLETED" && (
              <div className="mt-2 rounded-lg bg-accent-50 px-3 py-2 text-[12px] text-accent-700">
                <Icon name="check" className="mr-1 inline h-3.5 w-3.5" />
                Начислено {formatPoints(application.task.points)} КП
                {application.completedAt ? ` · ${formatDate(application.completedAt)}` : ""}
              </div>
            )}

            {(application.status === "REJECTED" || application.status === "WITHDRAWN" || application.status === "NO_SHOW") && (
              <div className="mt-2 rounded-lg bg-brand-50 px-3 py-2 text-[12px] text-brand-500">
                {STAFF_APPLICATION_LABEL[application.status]}
                {application.decidedBy ? ` · ${application.decidedBy.fullName}` : ""}
                {application.note ? ` · «${application.note}»` : ""}
              </div>
            )}
          </section>

          <section className="card card-pad">
            <ApplicationThread
              application={{ id: application.id, messages: application.messages }}
              canWrite
              taskId={application.taskId}
              userId={user.id}
              title="Чат с учеником"
              compact
            />
          </section>
        </div>
      </div>
      <PageRealtime events={["application.message", "application.updated"]} />
    </AppShell>
  );
}
