import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireAnyRole } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { formatPoints, formatDate } from "@/lib/points";
import { CAN_REPORT } from "@/lib/roles";
import { formatClassName, normalizeClassName } from "@/lib/classes";

export const dynamic = "force-dynamic";

const DAY = 24 * 3600 * 1000;
const iso = (d: Date) => d.toISOString().slice(0, 10);

export default async function ClassReportPage({
  params,
  searchParams,
}: {
  params: { className: string };
  searchParams: { from?: string; to?: string };
}) {
  const user = await requireAnyRole(CAN_REPORT);

  const raw = decodeURIComponent(params.className);
  const className = normalizeClassName(raw) || raw;

  const now = new Date();
  const defFrom = new Date(now.getTime() - 30 * DAY);
  const to = searchParams.to ? new Date(`${searchParams.to}T23:59:59`) : now;
  const from = searchParams.from ? new Date(`${searchParams.from}T00:00:00`) : defFrom;
  const fromStr = iso(from);
  const toStr = iso(to);

  const applications = await prisma.taskApplication.findMany({
    where: {
      status: "COMPLETED",
      completedAt: { gte: from, lte: to },
      classSnapshot: className,
    },
    include: {
      student: { select: { id: true, fullName: true, className: true, leftAt: true, leftReason: true } },
      task: { include: { category: true } },
    },
    orderBy: { completedAt: "desc" },
  });

  // ученики класса: текущие + те, кто участвовал в период (перевелись/выбыли)
  const currentStudents = await prisma.user.findMany({
    where: { role: "STUDENT", status: "ACTIVE", className },
    orderBy: { fullName: "asc" },
    select: { id: true, fullName: true, className: true, totalEarned: true, leftAt: true },
  });

  const perStudent = new Map<string, { id: string; name: string; points: number; done: number; left: boolean }>();
  for (const a of applications) {
    const row = perStudent.get(a.student.id) || {
      id: a.student.id,
      name: a.student.fullName,
      points: 0,
      done: 0,
      left: Boolean(a.student.leftAt),
    };
    row.points += a.task.points;
    row.done += 1;
    perStudent.set(a.student.id, row);
  }
  for (const s of currentStudents) {
    if (!perStudent.has(s.id)) {
      perStudent.set(s.id, { id: s.id, name: s.fullName, points: 0, done: 0, left: Boolean(s.leftAt) });
    }
  }
  const students = [...perStudent.values()].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));

  const totalPoints = applications.reduce((s, a) => s + a.task.points, 0);
  const participants = applications.length;
  const leftParticipants = applications.filter((a) => a.student.leftAt).length;

  // мероприятия (задания) периода с участниками
  const byTask = new Map<
    string,
    { id: string; title: string; date: Date; points: number; icon: string; category: string; participants: { name: string; left: boolean }[] }
  >();
  for (const a of applications) {
    const row = byTask.get(a.taskId) || {
      id: a.taskId,
      title: a.task.title,
      date: a.completedAt ?? a.task.eventDate,
      points: a.task.points,
      icon: a.task.category?.icon || "📌",
      category: a.task.category?.title || "Задание",
      participants: [] as { name: string; left: boolean }[],
    };
    row.participants.push({ name: a.student.fullName, left: Boolean(a.student.leftAt) });
    byTask.set(a.taskId, row);
  }
  const tasks = [...byTask.values()].sort((a, b) => b.date.getTime() - a.date.getTime());

  return (
    <AppShell user={user} active="/reports">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm text-brand-500">
        <Link href={`/reports?from=${fromStr}&to=${toStr}`} className="font-medium hover:text-brand-700">
          ← Отчёты по школе
        </Link>
        <span>/</span>
        <span className="font-semibold text-brand-900">{formatClassName(className)}</span>
      </div>

      <PageHeader
        title={`Класс ${formatClassName(className)}`}
        subtitle={`Период ${formatDate(from)} — ${formatDate(to)}. В статистику входят и ученики, которые перевелись или выбыли: учитывается класс на момент зачёта.`}
        action={
          <form action={`/reports/class/${encodeURIComponent(className)}`} className="flex flex-wrap items-end gap-2">
            <input name="from" type="date" defaultValue={fromStr} className="input py-1.5 text-[13px]" />
            <input name="to" type="date" defaultValue={toStr} className="input py-1.5 text-[13px]" />
            <button className="btn btn-ghost min-h-[34px] px-3 py-1.5 text-[13px]">Показать</button>
          </form>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-4">
          <div className="text-xs text-brand-400">Заработано классом</div>
          <div className="text-xl font-bold text-brand-900">{formatPoints(totalPoints)} КП</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-brand-400">Выполнено заданий</div>
          <div className="text-xl font-bold text-brand-900">{participants}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-brand-400">Учеников в классе</div>
          <div className="text-xl font-bold text-brand-900">{currentStudents.length}</div>
          {leftParticipants > 0 && <div className="mt-0.5 text-[11px] text-brand-400">в отчёте есть выбывшие: {leftParticipants}</div>}
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="card">
          <div className="border-b border-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-900">Кто принёс очки за период</div>
          <div className="divide-y divide-brand-50">
            {students.length === 0 && <div className="px-4 py-5 text-[13px] text-brand-400">Нет данных за период.</div>}
            {students.map((s, i) => (
              <div key={s.id} className="flex items-center gap-3 px-4 py-2">
                <span className="w-5 text-xs font-bold text-brand-300">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[13px] font-medium text-brand-900">{s.name}</span>
                    {s.left && <span className="badge badge-amber">выбыл</span>}
                  </div>
                  <div className="text-xs text-brand-400">{s.done} заданий</div>
                </div>
                <span className="text-[13px] font-bold text-brand-800">{formatPoints(s.points)} КП</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="border-b border-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-900">Мероприятия периода</div>
          <div className="divide-y divide-brand-50">
            {tasks.length === 0 && <div className="px-4 py-5 text-[13px] text-brand-400">За период заданий не выполняли.</div>}
            {tasks.map((t) => (
              <div key={t.id} className="px-4 py-2.5">
                <div className="flex items-start gap-2">
                  <span className="text-base">{t.icon}</span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/tasks/${t.id}`} className="line-clamp-1 text-[13px] font-semibold text-brand-900 hover:underline">
                      {t.title}
                    </Link>
                    <div className="text-xs text-brand-400">
                      {formatDate(t.date)} · {t.category} · {formatPoints(t.points)} КП
                    </div>
                  </div>
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {t.participants.map((p, idx) => (
                    <span key={`${t.id}-${idx}`} className="rounded-md bg-brand-50 px-1.5 py-0.5 text-[11px] text-brand-600">
                      {p.name}
                      {p.left ? " · выбыл" : ""}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
