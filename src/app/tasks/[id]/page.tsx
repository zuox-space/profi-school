import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { Alert } from "@/components/ui";
import { Coin, Icon } from "@/components/Icon";
import { ChatForm } from "@/components/ChatForm";
import { HelpModal } from "@/components/HelpModal";
import { ExpandableText } from "@/components/ExpandableText";
import { ProofUploader } from "@/components/ProofUploader";
import { LiveRefresh } from "@/components/LiveRefresh";
import { formatDate, formatDateTime, formatPoints } from "@/lib/points";
import { canManageTasks, ROLE_LABEL } from "@/lib/roles";
import { APPLICATION_STATUS_HINT, APPLICATION_STATUS_LABEL, applicationTone, freeSlots, STAFF_APPLICATION_LABEL, TASK_STATUS_LABEL } from "@/lib/tasks";
import {
  cancelTaskAction,
  completeApplicationAction,
  decideApplicationAction,
  respondAction,
  sendMessageAction,
  markNoShowAction,
  setProofAction,
  withdrawAction,
  submitForReviewAction,
  uploadProofAction,
} from "@/app/actions/tasks";

export const dynamic = "force-dynamic";

export default async function TaskPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { ok?: string; error?: string };
}) {
  const user = await requireUser();
  const isManager = canManageTasks(user.role);

  const task = await prisma.task.findUnique({
    where: { id: params.id },
    include: {
      category: true,
      createdBy: true,
      applications: {
        include: { student: true, messages: { include: { author: true }, orderBy: { createdAt: "asc" } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!task) notFound();

  const myApplication = task.applications.find((a) => a.studentId === user.id);
  const approved = task.applications.filter((a) => a.status === "APPROVED" || a.status === "COMPLETED").length;
  const pending = task.applications.filter((a) => a.status === "PENDING").length;
  const free = freeSlots(task.slots, approved + pending);

  // второй рейтинг (надёжность) для откликнувшихся — чтобы куратор видел, кому доверять
  const reviewerIds = task.applications.map((a) => a.studentId);
  const reliabilityRows = reviewerIds.length
    ? await prisma.taskApplication.groupBy({
        by: ["studentId", "status"],
        where: { studentId: { in: reviewerIds }, status: { in: ["COMPLETED", "NO_SHOW"] } },
        _count: { _all: true },
      })
    : [];
  const reliability = new Map<string, { done: number; failed: number; score: number }>();
  for (const id of reviewerIds) reliability.set(id, { done: 0, failed: 0, score: 100 });
  for (const row of reliabilityRows) {
    const entry = reliability.get(row.studentId) ?? { done: 0, failed: 0, score: 100 };
    if (row.status === "COMPLETED") entry.done += row._count._all;
    if (row.status === "NO_SHOW") entry.failed += row._count._all;
    reliability.set(row.studentId, entry);
  }
  for (const [id, e] of reliability) {
    const total = e.done + e.failed;
    e.score = total === 0 ? 100 : Math.round((e.done / total) * 100);
  }

  const okMessages: Record<string, string> = {
    created: "Задание опубликовано — ученики уже видят его в списке.",
    sent: "Отклик отправлен. Куратор рассмотрит его и подтвердит назначение.",
    taken: "Задание взято — можно выполнять. Фото приложите в карточке задания.",
    proof: "Подтверждение приложено.",
    approved: "Ученик назначен на задание.",
    completed: "Выполнение засчитано, курпоинты начислены.",
    rejected: "Отклик отклонён — ученик увидит причину.",
    "no-show": "Отмечено невыполнение: штраф 10%, ученик уведомлён.",
    withdrawn: "Отклик отозван.",
    cancelled: "Задание отменено.",
  };
  const errMessages: Record<string, string> = {
    closed: "Набор на это задание закрыт.",
    full: "Свободных мест не осталось.",
    already: "Вы уже откликнулись на это задание.",
    "already-decided": "Этот отклик уже обработан.",
    "no-slots": "Все места уже заняты.",
    "not-assigned": "Засчитать можно только назначенного ученика.",
    "thread-closed": "Обсуждение закрыто: задание завершено.",
    "empty-message": "Введите текст сообщения.",
    "proof-needed": "Для зачёта нужно фото: ученик ещё не приложил подтверждение.",
    "proof-required": "Вставьте ссылку на фото.",
    "proof-bad-url": "Ссылка должна начинаться с http:// или https://",
    "proof-not-allowed": "Приложить фото можно только после назначения.",
    "cannot-withdraw": "Отозвать можно только отклик на рассмотрении.",
    forbidden: "Недостаточно прав.",
    "not-found": "Запись не найдена.",
  };

  return (
    <AppShell user={user} active="/tasks">
            <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link href="/tasks" className="text-sm font-medium text-brand-500 hover:text-brand-700">
          ← Все задания
        </Link>
        {isManager && (
          <Link href={`/tasks/${task.id}/edit`} className="ml-auto btn btn-ghost px-3 py-1.5 text-[13px]">
            Редактировать задание
          </Link>
        )}
      </div>


      <div className="grid gap-5 lg:grid-cols-3">
        {/* основная карточка задания */}
        <div className="min-w-0 space-y-5 lg:col-span-2">
          <div className="card overflow-hidden">
            <div className="relative bg-gradient-to-br from-brand-800 via-brand-700 to-brand-900 p-6 text-white">
              <div className="hero-grid absolute inset-0 opacity-40" />
              {!isManager && myApplication && (
        <span
          className={`absolute left-0 top-0 z-10 inline-flex items-center gap-1 rounded-br-lg px-2.5 py-1 text-[11px] font-semibold leading-none text-white shadow-sm ${
            myApplication.status === "APPROVED"
              ? "bg-accent-600"
              : myApplication.status === "COMPLETED"
                ? "bg-brand-500"
                : myApplication.status === "REJECTED" || myApplication.status === "WITHDRAWN" || myApplication.status === "NO_SHOW"
                  ? "bg-rose-600"
                  : myApplication.status === "SUBMITTED"
                    ? "bg-amber-500"
                    : "bg-amber-500"
          }`}
          title={APPLICATION_STATUS_HINT[myApplication.status]}
        >
          {APPLICATION_STATUS_LABEL[myApplication.status]}
        </span>
      )}
              {!isManager && <HelpModal points={task.points} />}
              <div className="relative">
                <div className="flex flex-wrap items-center gap-2 pr-9">
                  <span className="badge bg-white/15 text-white">{task.category?.icon} {task.category?.title || "Задание"}</span>
                  <span className="badge bg-white/15 text-white">{TASK_STATUS_LABEL[task.status]}</span>{task.hot && <span className="badge bg-white/15 text-white">🔥 горячий заказ</span>}
                  <span className="badge bg-white/15 text-white">
                    {task.needsApproval ? "С согласованием" : "Без согласования"}
                  </span>
                  {task.audienceParallels.length > 0 && (
                    <span className="badge bg-white/15 text-white">параллели {task.audienceParallels.join(", ")}</span>
                  )}
                  {task.minTotalEarned > 0 && (
                    <span className="badge bg-white/15 text-white">с {task.minTotalEarned} КП</span>
                  )}
                  {task.photoPolicy !== "NONE" && (
                    <span className="badge bg-white/15 text-white">
                      {task.photoPolicy === "REQUIRED" ? "Фото обязательно" : "Фото по желанию"}
                    </span>
                  )}
                </div>
                <h1 className="mt-3 text-2xl font-bold leading-tight sm:text-[28px]">{task.title}</h1>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-brand-100">
                  <span className="inline-flex items-center gap-1.5">
                    <Icon name="clock" className="h-4 w-4" /> {formatDate(task.eventDate)}
                  </span>
                  {task.location && (
                    <span className="inline-flex items-center gap-1.5">
                      <Icon name="home" className="h-4 w-4" /> {task.location}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <Icon name="users" className="h-4 w-4" /> свободно {free} из {task.slots}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-50 px-4 py-3">
                <div className="flex items-center gap-2">
                  <Coin size={30} label={false} />
                  <span className="text-lg font-bold text-brand-900">{formatPoints(task.points)} КП</span>
                </div>
                <div className="text-xs text-brand-500">
                  Автор: {task.createdBy.fullName} · {ROLE_LABEL[task.createdBy.role]}
                </div>
              </div>

              <div className="mt-5">
                <div className="text-xs font-semibold uppercase tracking-wide text-brand-400">Описание</div>
                <div className="mt-2"><ExpandableText text={task.description} lines={3} /></div>
                {Array.isArray(task.links) && task.links.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(task.links as { title: string; url: string }[]).map((l, i) => (
                      <a key={`${l.url}-${i}`} href={l.url} target="_blank" rel="noreferrer noopener" className="btn btn-ghost px-3 py-1.5 text-xs">
                        {l.title || `Ссылка ${i + 1}`}
                      </a>
                    ))}
                  </div>
                )}
                <div className="mt-3 text-xs text-brand-400">
                  Создано {formatDate(task.createdAt)} · изменено {formatDate(task.updatedAt)}
                </div>
              </div>

              {task.deadline && (
                <p className="mt-4 text-xs text-brand-400">
                  Отклики принимаются до {formatDate(task.deadline)}
                </p>
              )}

              {isManager && (
              <div className="mt-4 grid grid-cols-3 gap-2">
                <Mini label="Слотов" value={`${task.slots}`} />
                <Mini label="Назначено" value={`${approved}`} />
                <Mini label="Ждут решения" value={`${pending}`} />
              </div>
              )}
            </div>
          </div>

        </div>

        {/* правая колонка */}
        <div className="min-w-0 space-y-5 lg:col-span-1">
          {/* отклик ученика */}
          {!isManager && (
            <div id="respond" className="card card-pad">
              {myApplication ? (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-brand-900">Ваш отклик</div>
                      <div className="text-xs text-brand-400">отправлен {formatDateTime(myApplication.createdAt)}</div>
                    </div>
                    <span className={`badge ${applicationTone(myApplication.status)}`}>
                      {APPLICATION_STATUS_LABEL[myApplication.status]}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-brand-500">{APPLICATION_STATUS_HINT[myApplication.status]}</p>

                  {myApplication.status === "PENDING" && (
                    <form action={withdrawAction} className="mt-3">
                      <input type="hidden" name="applicationId" value={myApplication.id} />
                      <button className="tap text-xs font-semibold text-rose-600 hover:underline">Отозвать отклик</button>
                    </form>
                  )}

                  {(myApplication.status === "APPROVED" || myApplication.status === "SUBMITTED") && task.photoPolicy !== "NONE" && (
                    <ProofUploader
                      key={myApplication.proofUrl || "no-proof"}
                      applicationId={myApplication.id}
                      proofUrl={myApplication.proofUrl}
                      required={task.photoPolicy === "REQUIRED"}
                      submitted={myApplication.status === "SUBMITTED"}
                      submitAction={submitForReviewAction}
                    />
                  )}


                  <Thread application={myApplication} canWrite={myApplication.status !== "COMPLETED" && myApplication.status !== "WITHDRAWN"} taskId={task.id} userId={user.id} />
                </div>
              ) : task.status === "OPEN" && free > 0 ? (
                <form action={respondAction} className="space-y-3">
                  <input type="hidden" name="taskId" value={task.id} />
                  <div>
                    <div className="text-sm font-semibold text-brand-900">Откликнуться на задание</div>
                    <p className="mt-1 text-xs text-brand-400">
                      Напишите пару слов о себе. Если хотите сначала только спросить — задайте вопрос здесь же, куратор ответит в чате.
                    </p>
                  </div>
                  <textarea
                    name="message"
                    className="input min-h-[92px]"
                    placeholder="Например: могу провести квест для 5 «А» и 5 «Б». Уточните, нужно ли готовить реквизит?"
                  />
                  <button className="btn btn-accent w-full py-2.5">Отправить отклик или вопрос</button>
                </form>
              ) : (
                <div className="text-sm text-brand-500">
                  {task.status === "OPEN" ? "Свободных мест нет — но можно откликнуться на другие задания." : "Набор на задание закрыт."}{" "}
                  <Link href="/tasks" className="font-semibold text-brand-700 hover:underline">
                    К списку заданий
                  </Link>
                </div>
              )}
            </div>
          )}
          {isManager && (
            <>
              <div className="card">
                <div className="flex items-center justify-between border-b border-brand-50 px-5 py-4">
                  <div className="font-semibold text-brand-900">Отклики учеников</div>
                  <span className="badge badge-amber">ждут: {pending}</span>
                </div>
                <div className="divide-y divide-brand-50">
                  {task.applications.length === 0 && (
                    <div className="px-5 py-6 text-sm text-brand-400">Пока никто не откликнулся.</div>
                  )}
                  {task.applications.map((a) => (
                    <div key={a.id} id={`app-${a.id}`} className="px-5 py-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-brand-900">{a.student.fullName}</div>
                          <div className="text-xs text-brand-400">
                            {a.student.className || "—"} · {formatDateTime(a.createdAt)}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {(() => {
                            const rel = reliability.get(a.studentId);
                            if (!rel) return null;
                            const tone = rel.score >= 80 ? "badge-green" : rel.score >= 50 ? "badge-amber" : "badge-red";
                            return (
                              <span className={`badge ${tone}`} title={`Выполнено: ${rel.done}, не выполнено: ${rel.failed}`}>
                                надёжность {rel.score}%
                              </span>
                            );
                          })()}
                          <span className={`badge ${applicationTone(a.status)}`}>{STAFF_APPLICATION_LABEL[a.status]}</span>
                        </div>
                      </div>

                      {a.message && <p className="mt-2 rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-700">{a.message}</p>}

                      <Thread application={a} canWrite={a.status !== "COMPLETED" && a.status !== "WITHDRAWN"} taskId={task.id} userId={user.id} compact />

                      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                        {a.status === "PENDING" && (
                          <>
                            <form action={decideApplicationAction} className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                              <input type="hidden" name="applicationId" value={a.id} />
                              <input type="hidden" name="decision" value="approve" />
                              <input name="note" className="input min-w-0 flex-1 py-1.5 text-[13px]" placeholder="Комментарий для ученика" />
                              <button className="btn btn-primary w-full shrink-0 px-3 py-1.5 text-xs sm:w-auto">Назначить</button>
                            </form>
                            <form action={decideApplicationAction} className="shrink-0">
                              <input type="hidden" name="applicationId" value={a.id} />
                              <input type="hidden" name="decision" value="reject" />
                              <input type="hidden" name="note" value="Отклик не подошёл" />
                              <button className="btn btn-danger w-full px-3 py-1.5 text-xs sm:w-auto">Отклонить</button>
                            </form>
                          </>
                        )}

                        {(a.status === "APPROVED" || a.status === "SUBMITTED") && (
                          <form action={markNoShowAction}>
                            <input type="hidden" name="applicationId" value={a.id} />
                            <button className="btn btn-ghost w-full px-3 py-1.5 text-xs text-rose-600 sm:w-auto">Не выполнил · −10%</button>
                          </form>
                        )}

                        {a.status === "SUBMITTED" && (
                          <form action={completeApplicationAction} className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                            <input type="hidden" name="applicationId" value={a.id} />
                            <input name="note" className="input min-w-0 flex-1 py-1.5 text-[13px]" placeholder="Комментарий (необязательно)" />
                            <button className="btn btn-accent w-full shrink-0 whitespace-nowrap px-3 py-1.5 text-xs sm:w-auto">
                              Засчитать · +{formatPoints(task.points)} КП
                            </button>
                          </form>
                        )}

                        {a.status === "APPROVED" && (
                          <span className="text-[11px] text-brand-400">
                            Ждём выполнение: засчитать можно после того, как ученик отправит фото на проверку.
                          </span>
                        )}

                        {a.status === "COMPLETED" && (
                          <span className="text-xs font-semibold text-accent-600">
                            Начислено {formatPoints(task.points)} КП · {a.completedAt ? formatDate(a.completedAt) : ""}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {task.status !== "CANCELLED" && (
                <form action={cancelTaskAction} className="card card-pad">
                  <input type="hidden" name="taskId" value={task.id} />
                  <div className="text-sm font-semibold text-brand-900">Служебные действия</div>
                  <p className="mt-1 text-xs text-brand-400">
                    Отмена закроет задание и отклонит необработанные отклики. Уже начисленные КП не отзываются.
                  </p>
                  <button className="btn btn-danger mt-3 w-full">Отменить задание</button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
      <LiveRefresh intervalMs={5000} />
    </AppShell>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-brand-100 px-2.5 py-2 text-center sm:px-4 sm:py-3 sm:text-left">
      <div className="text-[10px] font-medium uppercase leading-tight tracking-wide text-brand-400 sm:text-xs">{label}</div>
      <div className="mt-0.5 text-[15px] font-semibold leading-tight text-brand-900 sm:mt-1 sm:text-base">{value}</div>
    </div>
  );
}

type ThreadApplication = {
  id: string;
  messages: { id: string; text: string; createdAt: Date; authorId: string; author: { fullName: string; role: string } }[];
};

function Thread({
  application,
  canWrite,
  taskId,
  userId,
  compact = false,
}: {
  application: ThreadApplication;
  canWrite: boolean;
  taskId: string;
  userId: string;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "mt-3" : "mt-4"}>
      <div className="mb-1.5 flex items-center justify-between text-xs text-brand-400">
        <span className="font-semibold uppercase tracking-wide">Чат с куратором</span>
        {application.messages.length > 0 && <span>{application.messages.length} сообщ.</span>}
      </div>

      <div className="flex max-h-[280px] flex-col gap-2 overflow-y-auto rounded-xl border border-brand-100 bg-brand-50/40 p-2.5">
        {application.messages.length === 0 && (
          <div className="py-3 text-center text-xs text-brand-400">Сообщений пока нет — напишите первым.</div>
        )}
        {application.messages.map((m) => {
          const mine = m.authorId === userId;
          const staff = m.author.role !== "STUDENT";
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-3 py-1.5 text-[13px] leading-snug ${
                  mine
                    ? "rounded-br-sm bg-brand-700 text-white"
                    : staff
                      ? "rounded-bl-sm bg-white text-brand-800 ring-1 ring-accent-200"
                      : "rounded-bl-sm bg-white text-brand-800 ring-1 ring-brand-100"
                }`}
              >
                {!mine && (
                  <div className="mb-0.5 flex items-center gap-1.5 text-[11px] font-medium text-brand-500">
                    {m.author.fullName}
                    {staff && <span className="rounded bg-accent-500 px-1 text-[10px] font-semibold text-white">школа</span>}
                  </div>
                )}
                <div className={mine ? "whitespace-pre-line" : "whitespace-pre-line text-brand-800"}>{m.text}</div>
                <div className={`mt-0.5 text-right text-[10px] ${mine ? "text-brand-200" : "text-brand-400"}`}>
                  {formatDateTime(m.createdAt)}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {canWrite && (
        <div className="mt-2">
          <ChatForm
            action={sendMessageAction}
            hidden={{ applicationId: application.id, taskId }}
            compact
            placeholder="Сообщение…"
          />
        </div>
      )}
    </div>
  );
}
