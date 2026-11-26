import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { Coin } from "@/components/Icon";
import { Alert, EmptyState } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { formatDate, formatPoints } from "@/lib/points";
import { canManageTasks } from "@/lib/roles";
import { APPLICATION_STATUS_LABEL, applicationTone, freeSlots, TASK_STATUS_LABEL } from "@/lib/tasks";

export const dynamic = "force-dynamic";

const iso = (d: Date) => d.toISOString().slice(0, 10);

export default async function TasksPage({
  searchParams,
}: {
  searchParams: { ok?: string; error?: string; q?: string; from?: string; to?: string; status?: string; cat?: string; cs?: string; ce?: string };
}) {
  const user = await requireUser();
  const isStudent = user.role === "STUDENT";
  const isManager = canManageTasks(user.role);

  const q = (searchParams.q || "").trim();
  const from = searchParams.from ? new Date(`${searchParams.from}T00:00:00`) : null;
  const to = searchParams.to ? new Date(`${searchParams.to}T23:59:59`) : null;
  const status = searchParams.status || "";
  const categoryId = searchParams.cat || "";
  // когда задание создали впервые (только для сотрудников)
  const createdFrom = isManager && searchParams.cs ? new Date(`${searchParams.cs}T00:00:00`) : null;
  const createdTo = isManager && searchParams.ce ? new Date(`${searchParams.ce}T23:59:59`) : null;

  const [tasks, myApplications, categories] = await Promise.all([
    prisma.task.findMany({
      where: {
        ...(isManager ? {} : { status: { in: ["OPEN", "CLOSED"] as const } }),
        ...(isManager
          ? {}
          : {
              AND: [
                { OR: [{ audienceParallels: { isEmpty: true } }, { audienceParallels: { has: user.className ? parseInt(user.className, 10) : -1 } }] },
                { minTotalEarned: { lte: user.totalEarned } },
              ],
            }),
        ...(status ? { status: status as "OPEN" | "CLOSED" | "CANCELLED" } : {}),
        ...(categoryId ? { categoryId } : {}),
        ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
        ...(from || to
          ? { eventDate: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
          : {}),
        ...(createdFrom || createdTo
          ? { createdAt: { ...(createdFrom ? { gte: createdFrom } : {}), ...(createdTo ? { lte: createdTo } : {}) } }
          : {}),
      },
      include: { category: true, createdBy: true, applications: true },
      orderBy: [{ hot: "desc" }, { eventDate: "asc" }],
      take: 100,
    }),
    isStudent
      ? prisma.taskApplication.findMany({
          where: { studentId: user.id },
          include: { task: { include: { category: true } } },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
    prisma.category.findMany({ orderBy: { title: "asc" } }),
  ]);

  const myApplicationByTask = new Map(myApplications.map((a) => [a.taskId, a]));
  const pendingTotal = tasks.reduce((acc, t) => acc + t.applications.filter((a) => a.status === "PENDING").length, 0);
  const filtered = Boolean(q || from || to || status || categoryId || createdFrom || createdTo);

  return (
    <AppShell user={user} active="/tasks">
      <PageHeader
        title="Задания школы"
        subtitle={
          isStudent
            ? "Выберите задание, выполните и получите курпоинты."
            : "Все задания школы. Откройте задание, чтобы разобрать отклики."
        }
        action={
          isManager ? (
            <Link href="/tasks/new" className="btn btn-primary">
              <Icon name="plus" className="h-4 w-4" /> Создать задание
            </Link>
          ) : null
        }
      />

      {isManager && pendingTotal > 0 && (
        <Alert kind="info">
          Откликов без решения: <b>{pendingTotal}</b>.
        </Alert>
      )}

      <form action="/tasks" className="mb-3 space-y-2 sm:flex sm:flex-wrap sm:items-end sm:gap-2 sm:space-y-0">
        <div className="min-w-0 sm:w-56">
          <label className="label whitespace-nowrap text-xs" htmlFor="q">
            Поиск
          </label>
          <input id="q" name="q" defaultValue={q} className="input w-full py-2 text-[13px] sm:py-1.5" placeholder="квест, субботник…" />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:gap-2">
          <div className="min-w-0">
            <label className="label whitespace-nowrap text-xs" htmlFor="from">
              Дата с
            </label>
            <input id="from" name="from" type="date" defaultValue={searchParams.from || ""} className="input w-full py-2 text-[13px] sm:w-auto sm:py-1.5" />
          </div>
          <div className="min-w-0">
            <label className="label whitespace-nowrap text-xs" htmlFor="to">
              по
            </label>
            <input id="to" name="to" type="date" defaultValue={searchParams.to || ""} className="input w-full py-2 text-[13px] sm:w-auto sm:py-1.5" />
          </div>
        </div>
        {isManager && (
          <div className="grid grid-cols-2 gap-2 sm:flex sm:gap-2">
            <div className="min-w-0">
              <label className="label whitespace-nowrap text-xs" htmlFor="cs">
                Создано с
              </label>
              <input
                id="cs"
                name="cs"
                type="date"
                defaultValue={searchParams.cs || ""}
                className="input w-full py-2 text-[13px] sm:w-auto sm:py-1.5"
              />
            </div>
            <div className="min-w-0">
              <label className="label whitespace-nowrap text-xs" htmlFor="ce">
                Создано по
              </label>
              <input
                id="ce"
                name="ce"
                type="date"
                defaultValue={searchParams.ce || ""}
                className="input w-full py-2 text-[13px] sm:w-auto sm:py-1.5"
              />
            </div>
          </div>
        )}
        <div className="min-w-0">
          <label className="label whitespace-nowrap text-xs" htmlFor="cat">
            Категория
          </label>
          <select id="cat" name="cat" defaultValue={categoryId} className="input w-full py-2 text-[13px] sm:w-auto sm:py-1.5">
            <option value="">Все</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.icon} {c.title}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end gap-2">          <div className="min-w-0 flex-1 sm:flex-none">
            <label className="label whitespace-nowrap text-xs" htmlFor="status">
              Статус
            </label>
            <select id="status" name="status" defaultValue={status} className="input w-full py-2 text-[13px] sm:w-auto sm:py-1.5">
              <option value="">Все</option>
              <option value="OPEN">Набор открыт</option>
              <option value="CLOSED">Набор закрыт</option>
              {isManager && <option value="CANCELLED">Отменено</option>}
            </select>
          </div>
          <button className="btn btn-primary min-h-[38px] shrink-0 px-4 py-2 text-[13px] sm:min-h-[34px] sm:py-1.5">Показать</button>
        </div>
        <div className="flex items-center gap-2">
          {filtered && (
            <a href="/tasks" className="tap text-[13px] font-semibold text-brand-600 hover:underline">
              сбросить
            </a>
          )}
          <span className="ml-auto text-xs text-brand-400 sm:ml-0">заданий: {tasks.length}</span>
        </div>
      </form>

      {tasks.length === 0 ? (
        <EmptyState
          title={filtered ? "Ничего не нашли" : "Заданий пока нет"}
          text={
            filtered
              ? "Измените запрос или снимите фильтры по датам."
              : isManager
                ? "Создайте первое задание — ученики увидят его и смогут откликнуться."
                : "Как только школа опубликует задание, оно появится здесь."
          }
          action={
            isManager && !filtered ? (
              <Link href="/tasks/new" className="btn btn-primary">
                Создать задание
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2">
          {tasks.map((t) => {
            const approved = t.applications.filter((a) => a.status === "APPROVED" || a.status === "COMPLETED").length;
            const pending = t.applications.filter((a) => a.status === "PENDING").length;
            const free = freeSlots(t.slots, approved + pending);
            const mine = myApplicationByTask.get(t.id);
            return (
              <Link
                key={t.id}
                href={`/tasks/${t.id}`}
                className={`block rounded-xl2 border bg-white p-3 transition hover:border-brand-300 hover:shadow-sm ${t.hot ? "border-amber-200" : "border-brand-100"}`}
              >
                <div className="flex items-start gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-base">
                    {t.category?.icon || "📌"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="line-clamp-2 text-[13px] font-semibold leading-snug text-brand-900">{t.title}</div>
                      <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-brand-200 px-2 py-1 text-[12px] font-bold leading-none text-brand-900">
                        <Coin size={14} label={false} />
                        {formatPoints(t.points)} КП
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-brand-400">
                      <span>{formatDate(t.eventDate)}</span>
                      {isManager && <span>· создано {formatDate(t.createdAt)}</span>}
                      {t.location && <span>· {t.location}</span>}
                      <span>· свободно {free} из {t.slots}</span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {t.hot && <span className="badge badge-amber">🔥 горячее</span>}
                      {!t.needsApproval && <span className="badge">без согласования</span>}
                      {t.photoPolicy === "REQUIRED" && <span className="badge">нужно фото</span>}
                      {mine ? (
                        <span className={`badge ${applicationTone(mine.status)}`}>{APPLICATION_STATUS_LABEL[mine.status]}</span>
                      ) : t.status === "CLOSED" || free <= 0 ? (
                        <span className="badge">мест нет</span>
                      ) : (
                        <span className="badge badge-green">можно откликнуться</span>
                      )}
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
