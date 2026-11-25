import Link from "next/link";
import { prisma } from "@/lib/db";
import { InfoModal } from "@/components/InfoModal";
import { isStaff as isStaffRole } from "@/lib/roles";
import { requireUser } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { Coin } from "@/components/Icon";
import { formatPoints, levelFor } from "@/lib/points";
import { formatClassName } from "@/lib/classes";

export const dynamic = "force-dynamic";

export default async function RatingPage({ searchParams }: { searchParams: { q?: string; tab?: string } }) {
  const user = await requireUser();
  const isStudent = user.role === "STUDENT";
  const q = (searchParams.q || "").trim();
  const isStaff = isStaffRole(user.role);
  const wantsReliability = searchParams.tab === "reliability";
  const tab = wantsReliability && isStaff ? "reliability" : "points";

  const top = await prisma.user.findMany({
    where: {
      status: "ACTIVE",
      role: "STUDENT",
      hideFromRating: false,
      ...(q
        ? {
            OR: [
              { fullName: { contains: q, mode: "insensitive" } },
              { nickname: { contains: q, mode: "insensitive" } },
              { className: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ totalEarned: "desc" }, { fullName: "asc" }],
    take: 50,
    select: { id: true, fullName: true, nickname: true, className: true, totalEarned: true, level: true },
  });

  const myPlace = await prisma.user.count({
    where: { status: "ACTIVE", role: "STUDENT", totalEarned: { gt: user.totalEarned } },
  });

  const classStats = await prisma.user.groupBy({
    by: ["className"],
    where: { status: "ACTIVE", role: "STUDENT", className: { not: null } },
    _sum: { totalEarned: true },
    _count: { _all: true },
  });

  // второй рейтинг: надёжность = выполнено / (назначено + невыполнено)
  const apps = await prisma.taskApplication.findMany({
    where: { status: { in: ["APPROVED", "COMPLETED", "NO_SHOW"] }, student: { status: "ACTIVE", leftAt: null } },
    select: { studentId: true, status: true, student: { select: { id: true, fullName: true, nickname: true, className: true } } },
  });
  const relMap = new Map<string, { id: string; name: string; className: string | null; approved: number; completed: number; noShow: number }>();
  for (const a of apps) {
    const row = relMap.get(a.studentId) || {
      id: a.student.id,
      name: a.student.nickname || a.student.fullName,
      className: a.student.className,
      approved: 0,
      completed: 0,
      noShow: 0,
    };
    if (a.status === "COMPLETED") row.completed += 1;
    if (a.status === "NO_SHOW") row.noShow += 1;
    row.approved += a.status === "APPROVED" ? 1 : 0;
    relMap.set(a.studentId, row);
  }
  const reliability = [...relMap.values()]
    .map((r) => {
      const total = r.completed + r.noShow;
      const score = total === 0 ? 100 : Math.round((r.completed / total) * 100);
      return { ...r, score, total };
    })
    .filter((r) => !q || r.name.toLowerCase().includes(q.toLowerCase()) || (r.className || "").toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.score - a.score || b.completed - a.completed)
    .slice(0, 50);

  const medal = (i: number) => (i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}`);

  return (
    <AppShell user={user} active="/rating">
      <PageHeader
        title="Рейтинг участников"
        subtitle={
          isStudent
            ? "В рейтинге видны только псевдонимы: фамилии и персональные данные не публикуются."
            : "Ученики отсортированы по заработанным курпоинтам. Поиск — по ФИО, псевдониму или классу."
        }
        action={isStudent ? <span className="badge badge-blue">Ваше место: #{myPlace + 1}</span> : null}
      />

      

      {tab === "reliability" && (
        <div className="card overflow-x-auto">
          <div className="border-b border-brand-50 px-4 py-2.5">
            <div className="text-sm font-semibold text-brand-900">Рейтинг надёжности</div>
            <p className="mt-0.5 text-xs text-brand-500">
              Считается по заданиям: выполнено против невыполненных после согласования. Отклик без решения не влияет.
            </p>
          </div>
          <table className="table-base min-w-[560px]">
            <thead>
              <tr>
                <th>#</th>
                <th>Ученик</th>
                <th>Класс</th>
                <th className="text-right">Выполнено</th>
                <th className="text-right">Не выполнил</th>
                <th className="text-right">Надёжность</th>
              </tr>
            </thead>
            <tbody>
              {reliability.map((r, i) => (
                <tr key={r.id}>
                  <td className="text-xs font-bold text-brand-300">{i + 1}</td>
                  <td className="font-medium text-brand-900">{r.name}</td>
                  <td className="text-brand-500">{formatClassName(r.className)}</td>
                  <td className="text-right">{r.completed}</td>
                  <td className="text-right">{r.noShow}</td>
                  <td className="text-right">
                    <span className={`font-bold ${r.score >= 80 ? "text-accent-600" : r.score >= 50 ? "text-amber-600" : "text-rose-600"}`}>{r.score}%</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className={tab === "reliability" ? "hidden" : ""}>      <form action="/rating" className="mb-3 flex flex-wrap gap-2">
        <input
          name="q"
          defaultValue={q}
          className="input w-full max-w-xs py-1.5 text-[13px]"
          placeholder={isStudent ? "Поиск по псевдониму или классу" : "Поиск по ФИО, классу или псевдониму"}
        />
        <button className="btn btn-ghost">Найти</button>
        {q && (
          <a href="/rating" className="btn btn-ghost">
            Сбросить
          </a>
        )}
      </form>

      <div className={`grid gap-4 ${isStudent ? "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" : ""}`}>
        <div className="card overflow-hidden">
          <div className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 border-b border-brand-100 bg-brand-50/50 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-brand-500">
            <span>#</span>
            <span>Участник</span>
            <span className="text-right">КП</span>
          </div>
          <div className="divide-y divide-brand-50">
            {top.length === 0 && <div className="px-4 py-6 text-sm text-brand-400">Никого не нашли.</div>}
            {top.map((s, i) => {
              const isMe = s.id === user.id;
              return (
                <div
                  key={s.id}
                  className={`grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2 ${isMe ? "bg-accent-300/10" : ""}`}
                >
                  <span className={`text-sm font-bold ${i < 3 ? "text-base" : "text-brand-400"}`}>{medal(i)}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[13px] font-semibold text-brand-900">{s.nickname || s.fullName}</span>
                      {isMe && <span className="badge badge-blue">это вы</span>}
                    </div>
                    <div className="truncate text-xs text-brand-400">
                      {formatClassName(s.className)} · {levelFor(s.totalEarned).icon} {s.level}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-right">
                    <span className="text-[13px] font-bold text-brand-900">{formatPoints(s.totalEarned)}</span>
                    <span className="text-xs text-brand-400">КП</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>
      </div>
    </AppShell>
  );
}
