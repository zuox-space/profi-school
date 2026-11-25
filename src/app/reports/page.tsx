import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireAnyRole } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { Stat } from "@/components/ui";
import { formatPoints, formatDate } from "@/lib/points";
import { CAN_REPORT } from "@/lib/roles";
import { classSortKey, formatClassName } from "@/lib/classes";

export const dynamic = "force-dynamic";

const DAY = 24 * 3600 * 1000;
const iso = (d: Date) => d.toISOString().slice(0, 10);

type Tab = "classes" | "tasks" | "top";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: { from?: string; to?: string; tab?: string; q?: string };
}) {
  const user = await requireAnyRole(CAN_REPORT);

  const now = new Date();
  const defFrom = new Date(now.getTime() - 30 * DAY);
  const to = searchParams.to ? new Date(`${searchParams.to}T23:59:59`) : now;
  const from = searchParams.from ? new Date(`${searchParams.from}T00:00:00`) : defFrom;
  const fromStr = iso(from);
  const toStr = iso(to);
  const tab: Tab = searchParams.tab === "tasks" ? "tasks" : searchParams.tab === "top" ? "top" : "classes";
  const q = (searchParams.q || "").trim().toLowerCase();

  const [students, completedApps, accruals, redemptions, classes, categories, allStudents] = await Promise.all([
    prisma.user.count({ where: { role: "STUDENT", status: "ACTIVE", leftAt: null } }),
    prisma.taskApplication.findMany({
      where: { status: "COMPLETED", completedAt: { gte: from, lte: to } },
      select: {
        classSnapshot: true,
        completedAt: true,
        student: { select: { id: true, fullName: true, className: true, leftAt: true } },
        task: { select: { id: true, title: true, points: true, categoryId: true } },
      },
    }),
    prisma.transaction.aggregate({ where: { type: "ACCRUAL", createdAt: { gte: from, lte: to } }, _sum: { amount: true } }),
    prisma.redemption.count({ where: { createdAt: { gte: from, lte: to } } }),
    prisma.user.groupBy({
      by: ["className"],
      where: { role: "STUDENT", status: "ACTIVE", className: { not: null }, leftAt: null },
      _count: { _all: true },
      _sum: { totalEarned: true },
    }),
    prisma.category.findMany(),
    prisma.user.findMany({
      where: { role: "STUDENT", status: "ACTIVE", leftAt: null },
      orderBy: { totalEarned: "desc" },
      take: 100,
      select: { id: true, fullName: true, className: true, totalEarned: true, nickname: true },
    }),
  ]);

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const tabLink = (t: Tab) => `/reports?tab=${t}&from=${fromStr}&to=${toStr}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  // ---- по классам
  const byClass = new Map<string, { points: number; done: number; students: Set<string> }>();
  for (const a of completedApps) {
    const key = a.classSnapshot || a.student.className || "—";
    const row = byClass.get(key) || { points: 0, done: 0, students: new Set<string>() };
    row.points += a.task.points;
    row.done += 1;
    row.students.add(a.student.id);
    byClass.set(key, row);
  }
  const ranking = [...byClass.entries()]
    .filter(([className]) => !q || className.toLowerCase().includes(q))
    .map(([className, v]) => ({ className, ...v }))
    .sort((a, b) => b.points - a.points);
  const maxPoints = Math.max(1, ...ranking.map((r) => r.points));

  // ---- по заданиям
  const byTask = new Map<string, { id: string; title: string; points: number; categoryId: string | null; done: number; students: Set<string>; last: Date }>();
  for (const a of completedApps) {
    const row = byTask.get(a.task.id) || {
      id: a.task.id,
      title: a.task.title,
      points: a.task.points,
      categoryId: a.task.categoryId,
      done: 0,
      students: new Set<string>(),
      last: a.completedAt ?? from,
    };
    row.done += 1;
    row.students.add(a.student.id);
    if (a.completedAt && a.completedAt > row.last) row.last = a.completedAt;
    byTask.set(a.task.id, row);
  }
  const taskRows = [...byTask.values()]
    .filter((t) => !q || t.title.toLowerCase().includes(q))
    .sort((a, b) => b.done - a.done || b.points - a.points);
  const periodPoints = completedApps.reduce((s, a) => s + a.task.points, 0);
  const leftInPeriod = completedApps.filter((a) => a.student.leftAt).length;

  // ---- топ учеников
  const top = allStudents
    .filter((s) => !q || s.fullName.toLowerCase().includes(q) || (s.nickname || "").toLowerCase().includes(q) || (s.className || "").toLowerCase().includes(q))
    .slice(0, 50);
  const periodByStudent = new Map<string, number>();
  for (const a of completedApps) {
    periodByStudent.set(a.student.id, (periodByStudent.get(a.student.id) || 0) + a.task.points);
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: "classes", label: "По классам" },
    { key: "tasks", label: "По заданиям" },
    { key: "top", label: "Топ учеников" },
  ];

  return (
    <AppShell user={user} active="/reports">
      <PageHeader
        title="Отчёты по школе"
        subtitle="Учитывается класс на момент зачёта — переводы и выбывшие ученики не искажают историю."
      />

      <form action="/reports" className="mb-3 flex flex-wrap items-end gap-2">
        <input type="hidden" name="tab" value={tab} />
        <div>
          <label className="label text-xs" htmlFor="from">Период с</label>
          <input id="from" name="from" type="date" defaultValue={fromStr} className="input py-1.5 text-[13px]" />
        </div>
        <div>
          <label className="label text-xs" htmlFor="to">по</label>
          <input id="to" name="to" type="date" defaultValue={toStr} className="input py-1.5 text-[13px]" />
        </div>
        <div className="min-w-0 flex-1 sm:max-w-xs">
          <label className="label text-xs" htmlFor="q">
            {tab === "classes" ? "Класс" : tab === "tasks" ? "Название задания" : "ФИО, класс или псевдоним"}
          </label>
          <input id="q" name="q" defaultValue={searchParams.q || ""} className="input py-1.5 text-[13px]" placeholder="поиск…" />
        </div>
        <button className="btn btn-primary min-h-[34px] px-3 py-1.5 text-[13px]">Показать</button>
        <a href={`/reports?tab=${tab}`} className="tap text-[13px] font-semibold text-brand-600 hover:underline">
          30 дней
        </a>
        <span className="ml-auto text-xs text-brand-400">{formatDate(from)} — {formatDate(to)}</span>
      </form>

      <div className="mb-3 flex flex-wrap items-center gap-1 border-b border-brand-100 pb-2">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={tabLink(t.key)}
            className={`rounded-lg px-3 py-1.5 text-[13px] font-medium transition ${
              tab === t.key ? "bg-brand-700 text-white" : "text-brand-600 hover:bg-brand-50"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Учеников" value={formatPoints(students)} hint="без выбывших" />
        <Stat label="Заданий выполнено" value={formatPoints(completedApps.length)} hint={`${formatPoints(periodPoints)} КП за период`} accent="accent" />
        <Stat label="Начислено КП" value={formatPoints(accruals._sum.amount || 0)} hint="по журналу" accent="brand-light" />
        <Stat label="Обменов наград" value={formatPoints(redemptions)} hint={leftInPeriod ? `выбывших в отчёте: ${leftInPeriod}` : "за период"} accent="green" />
      </div>

      {tab === "classes" && (
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="card">
            <div className="border-b border-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-900">Рейтинг классов за период</div>
            <div className="divide-y divide-brand-50">
              {ranking.length === 0 && <div className="px-4 py-5 text-[13px] text-brand-400">Нет данных.</div>}
              {ranking.map((r, i) => (
                <Link key={r.className} href={`/reports/class/${encodeURIComponent(r.className)}?from=${fromStr}&to=${toStr}`} className="block px-4 py-2 hover:bg-brand-50/50">
                  <div className="flex items-center gap-3">
                    <span className={`w-5 text-xs font-bold ${i < 3 ? "text-accent-600" : "text-brand-300"}`}>{i + 1}</span>
                    <span className="text-[13px] font-semibold text-brand-900">{formatClassName(r.className)}</span>
                    <span className="ml-auto text-[13px] font-bold text-brand-800">{formatPoints(r.points)} КП</span>
                    <span className="text-xs text-brand-400">{r.done} заданий</span>
                  </div>
                  <div className="ml-8 mt-1 h-1.5 overflow-hidden rounded-full bg-brand-100">
                    <div className="h-full rounded-full bg-gradient-to-r from-accent-500 to-brand-500" style={{ width: `${Math.round((r.points / maxPoints) * 100)}%` }} />
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="card overflow-x-auto">
            <div className="border-b border-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-900">Классы</div>
            <table className="table-base min-w-[520px]">
              <thead>
                <tr>
                  <th>Класс</th>
                  <th>Учеников</th>
                  <th>Участников</th>
                  <th>Заданий</th>
                  <th>КП за период</th>
                </tr>
              </thead>
              <tbody>
                {[...new Set([...classes.map((c) => c.className as string), ...byClass.keys()])]
                  .filter(Boolean)
                  .sort((a, b) => classSortKey(a).localeCompare(classSortKey(b)))
                  .filter((className) => !q || className.toLowerCase().includes(q))
                  .map((className) => {
                    const live = classes.find((c) => c.className === className);
                    const stat = byClass.get(className);
                    return (
                      <tr key={className} className="hover:bg-brand-50/40">
                        <td>
                          <Link href={`/reports/class/${encodeURIComponent(className)}?from=${fromStr}&to=${toStr}`} className="font-medium text-brand-900 underline decoration-brand-200 hover:decoration-brand-500">
                            {formatClassName(className)}
                          </Link>
                        </td>
                        <td>{live?._count._all ?? 0}</td>
                        <td>{stat?.students.size ?? 0}</td>
                        <td>{stat?.done ?? 0}</td>
                        <td className="font-semibold text-brand-800">{formatPoints(stat?.points ?? 0)}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "tasks" && (
        <div className="card mt-4 overflow-x-auto">
          <div className="flex items-center justify-between border-b border-brand-50 px-4 py-2.5">
            <div className="text-sm font-semibold text-brand-900">Задания за период</div>
            <span className="text-xs text-brand-400">выполнений: {taskRows.reduce((s, t) => s + t.done, 0)}</span>
          </div>
          <table className="table-base min-w-[720px]">
            <thead>
              <tr>
                <th>Задание</th>
                <th>Категория</th>
                <th className="text-right">КП за задание</th>
                <th>Выполнили</th>
                <th className="text-right">КП всего</th>
                <th>Последнее выполнение</th>
              </tr>
            </thead>
            <tbody>
              {taskRows.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-[13px] text-brand-400">За период выполненных заданий нет.</td>
                </tr>
              )}
              {taskRows.map((t) => (
                <tr key={t.id} className="hover:bg-brand-50/40">
                  <td>
                    <Link href={`/tasks/${t.id}`} className="font-medium text-brand-900 hover:underline">
                      {t.title}
                    </Link>
                  </td>
                  <td className="text-brand-500">
                    {catMap.get(t.categoryId || "")?.icon} {catMap.get(t.categoryId || "")?.title || "—"}
                  </td>
                  <td className="text-right text-brand-600">{formatPoints(t.points)}</td>
                  <td>{t.done} чел.</td>
                  <td className="text-right font-semibold text-brand-800">{formatPoints(t.done * t.points)}</td>
                  <td className="whitespace-nowrap text-brand-500">{formatDate(t.last)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "top" && (
        <div className="card mt-4">
          <div className="flex items-center justify-between border-b border-brand-50 px-4 py-2.5">
            <div className="text-sm font-semibold text-brand-900">Топ учеников</div>
            <span className="text-xs text-brand-400">КП за период и всего</span>
          </div>
          <table className="table-base min-w-[620px]">
            <thead>
              <tr>
                <th>#</th>
                <th>Ученик</th>
                <th>Класс</th>
                <th className="text-right">КП за период</th>
                <th className="text-right">Всего КП</th>
              </tr>
            </thead>
            <tbody>
              {top.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-[13px] text-brand-400">Никого не нашли.</td>
                </tr>
              )}
              {top.map((s, i) => (
                <tr key={s.id} className="hover:bg-brand-50/40">
                  <td className="text-xs font-bold text-brand-300">{i + 1}</td>
                  <td className="font-medium text-brand-900">{s.fullName}</td>
                  <td className="text-brand-500">{formatClassName(s.className)}</td>
                  <td className="text-right text-brand-600">{formatPoints(periodByStudent.get(s.id) || 0)}</td>
                  <td className="text-right font-semibold text-brand-800">{formatPoints(s.totalEarned)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}
