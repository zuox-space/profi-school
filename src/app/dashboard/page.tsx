import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { BalanceLive } from "@/components/realtime/BalanceLive";
import { AppShell, PageHeader } from "@/components/AppShell";
import { Alert, EmptyState } from "@/components/ui";
import { Coin, Icon } from "@/components/Icon";
import { LevelsModal } from "@/components/LevelsModal";
import { characterImage } from "@/lib/characters";
import { characterForUser, getLevelCharacters } from "@/lib/level-characters";
import { formatPoints, formatDate } from "@/lib/points";
import { getLevels, levelProgressWith } from "@/lib/levels";
import { canManageTasks, isAdmin, ROLE_LABEL } from "@/lib/roles";
import { APPLICATION_STATUS_LABEL, STAFF_APPLICATION_LABEL, applicationTone, freeSlots } from "@/lib/tasks";
import { formatClassName } from "@/lib/classes";

export const dynamic = "force-dynamic";

export default async function DashboardPage({ searchParams }: { searchParams: { error?: string } }) {
  const user = await requireUser();
  const isStudent = user.role === "STUDENT";

  const unreadList = await prisma.notification.findMany({
    where: { userId: user.id, readAt: null },
    orderBy: { createdAt: "desc" },
    take: 4,
  });
  const unreadTotal = await prisma.notification.count({ where: { userId: user.id, readAt: null } });
  const isManager = canManageTasks(user.role);

  const [openTasks, tasksCount, myApplications, pendingApplications, pendingUsers, awards, ratingAbove] =
    await Promise.all([
      prisma.task.findMany({
        where: { status: "OPEN", ...(isStudent ? { OR: [{ audienceParallels: { isEmpty: true } }, { audienceParallels: { has: user.className ? parseInt(user.className, 10) : -1 } }], minTotalEarned: { lte: user.totalEarned } } : {}) },
        include: { category: true, applications: true },
        orderBy: [{ hot: "desc" }, { eventDate: "asc" }],
        take: 5,
      }),
      prisma.task.count({ where: { status: "OPEN" } }),
      isStudent
        ? prisma.taskApplication.findMany({
            where: { studentId: user.id, status: { in: ["PENDING", "APPROVED", "SUBMITTED", "COMPLETED"] } },
            include: { task: { include: { category: true } } },
            orderBy: { createdAt: "desc" },
            take: 5,
          })
        : Promise.resolve([]),
      isManager
        ? prisma.taskApplication.findMany({
            where: { status: { in: ["PENDING", "SUBMITTED"] } },
            include: { task: true, student: true },
            orderBy: { createdAt: "asc" },
            take: 5,
          })
        : Promise.resolve([]),
      isAdmin(user.role) ? prisma.user.count({ where: { status: "PENDING" } }) : 0,
      prisma.award.findMany({ where: { isActive: true }, orderBy: { price: "asc" }, take: 3 }),
      prisma.user.count({ where: { status: "ACTIVE", role: "STUDENT", totalEarned: { gt: user.totalEarned } } }),
    ]);

  const levels = await getLevels();
  const progress = levelProgressWith(user.totalEarned, levels);
  const levelIndex = levels.findIndex((l) => l.name === progress.level.name);
  // задачи, на которые ученика назначили и которые ещё нужно выполнить
  // «на проверке» тоже остаётся в списке: ученик видит, что задание уже отправлено
  const todoTasks = myApplications.filter((a) => a.status === "APPROVED" || a.status === "SUBMITTED");

  const levelCharacters = await getLevelCharacters();
  const configuredHero = await characterForUser(progress.level.id, user.className);
  const hero = configuredHero ?? characterImage(user.className, levelIndex);

  return (
    <AppShell user={user} active="/dashboard">
      <PageHeader
        title={`Здравствуйте, ${user.fullName.split(" ")[1] || user.fullName}!`}
        subtitle={isStudent ? "Выбирайте задания школы, выполняйте и получайте курпоинты." : `${ROLE_LABEL[user.role]} · задания школы и отклики учеников`}
        action={
          isStudent ? null : (
            <Link href="/tasks/new" className="btn btn-primary">
              Создать задание
            </Link>
          )
        }
      />


      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        {/* левая колонка */}
        <div className="min-w-0 space-y-4">
          {isStudent ? (
            <div className="card relative">
              <div className="relative rounded-t-2xl bg-gradient-to-br from-brand-800 via-brand-700 to-brand-900 p-4 text-white">
                <div className="hero-grid absolute inset-0 opacity-50" />
                <div className="relative flex items-start justify-between gap-3">
                  <div className="min-w-0 pr-20 sm:pr-24">
                    <div className="text-xs font-semibold uppercase tracking-wider text-brand-200">Мой баланс</div>
                    <div className="mt-1.5 flex items-center gap-1.5 whitespace-nowrap">
                      <Coin size={26} label={false} />
                      <span className="text-[26px] font-bold leading-none sm:text-3xl"><BalanceLive initial={user.balance} /></span>
                      <span className="text-[11px] font-semibold text-brand-200">КП</span>
                    </div>

                  </div>

                </div>
                  <div className="pointer-events-none absolute -top-9 right-1 z-10">
                    {hero ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={hero} alt="" aria-hidden className="h-[140px] w-auto max-w-[124px] object-contain object-bottom drop-shadow-[0_10px_16px_rgba(0,20,35,0.4)] sm:h-[156px] sm:max-w-[142px]" />
                    ) : levelIndex === 4 ? (
                      <span className="text-3xl">👑</span>
                    ) : !user.className ? (
                      <Coin size={30} label={false} />
                    ) : null}
                  </div>
                <div className="relative mt-2 flex flex-col items-start gap-y-1">
                  <div className="text-[11px] leading-snug text-brand-100">
                    <span className="whitespace-nowrap">{progress.level.icon} {progress.level.name}</span>
                  </div>
                  <LevelsModal levels={levels} current={progress.level.name} className={user.className} characters={levelCharacters} />
                </div>

                <div className="relative mt-1 flex justify-between gap-2 text-[10px] font-medium text-brand-100/90">
                  <span className="whitespace-nowrap">заработано за всё время {formatPoints(user.totalEarned)} КП</span>
                  <span className="whitespace-nowrap">
                    {progress.level.next ? `до следующего ${formatPoints(progress.left)} КП` : "максимальный уровень"}
                  </span>
                </div>
                <div className="relative mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                  <div className="h-full rounded-full bg-gradient-to-r from-accent-400 to-accent-200" style={{ width: `${progress.percent}%` }} />
                </div>
              </div>
              <div className="grid grid-cols-3 divide-x divide-brand-100">
                <div className="p-3">
                  <div className="text-xs text-brand-400">Заработано</div>
                  <div className="text-base font-bold text-brand-900">{formatPoints(user.totalEarned)}</div>
                </div>
                <Link href="/rating" className="block p-3 hover:bg-brand-50/60">
                  <div className="text-xs text-brand-400">В рейтинге</div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-base font-bold text-brand-900">#{ratingAbove + 1}</div>
                    <Icon name="eye" className="h-4 w-4 shrink-0 text-brand-500" />
                    <span className="sr-only">Открыть рейтинг</span>
                  </div>
                </Link>
                <Link href="/my-applications" className="block p-3 hover:bg-brand-50/60">
                  <div className="text-xs text-brand-400">Откликов</div>
                  <div className="text-base font-bold text-brand-900">{myApplications.length}</div>
                </Link>
              </div>
            </div>
          ) : (
            <div className="card p-4">
              <div className="text-sm font-semibold text-brand-900">Сводка</div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <Link href="/tasks" className="rounded-lg border border-brand-100 px-3 py-2 hover:border-brand-300">
                  <div className="text-[11px] leading-tight text-brand-400">Открытых заданий</div>
                  <div className="text-base font-bold text-brand-900">{tasksCount}</div>
                </Link>
                <Link href="/applications?status=pending" className="rounded-lg border border-brand-100 px-3 py-2 hover:border-brand-300">
                  <div className="text-[11px] leading-tight text-brand-400">Откликов ждут</div>
                  <div className="text-base font-bold text-amber-600">{pendingApplications.length}</div>
                </Link>
                <Link href="/admin/requests" className="rounded-lg border border-brand-100 px-3 py-2 hover:border-brand-300">
                  <div className="text-[11px] leading-tight text-brand-400">Заявок на регистрацию</div>
                  <div className="text-base font-bold text-brand-900">{pendingUsers}</div>
                </Link>
              </div>
            </div>
          )}

        </div>

        {/* правая колонка */}
        <div className="min-w-0 space-y-4">
          {isStudent ? (
            <div className="card">
              <div className="flex items-center justify-between border-b border-brand-50 px-4 py-2.5">
                <div className="text-sm font-semibold text-brand-900">Нужно выполнить</div>
                <Link href="/my-applications" className="tap text-xs font-semibold text-brand-600 hover:underline">
                  все задания
                </Link>
              </div>
              {todoTasks.length === 0 ? (
                <div className="px-4 py-4 text-[13px] text-brand-400">
                  Задач к выполнению нет — откликнитесь на новое задание.
                </div>
              ) : (
                <div className="divide-y divide-brand-50">
                  {todoTasks.slice(0, 3).map((a) => (
                    <Link key={a.id} href={`/tasks/${a.taskId}`} className="flex items-center gap-2 px-4 py-2.5 hover:bg-brand-50/50">
                      <span className="text-base">{a.task.category?.icon || "📌"}</span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-medium text-brand-900">{a.task.title}</div>
                        <div className="truncate text-xs text-brand-400">
                          {formatDate(a.task.eventDate)} · {formatPoints(a.task.points)} КП
                        </div>
                      </div>
                      <span className={`badge shrink-0 ${a.status === "SUBMITTED" ? "badge-amber" : a.task.needsApproval ? "badge-green" : "badge-blue"}`}>
                        {a.status === "SUBMITTED" ? "на проверке" : a.task.needsApproval ? "вы назначены" : "вы взяли"}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="card">
              <div className="flex items-center justify-between border-b border-brand-50 px-4 py-2.5">
                <div className="text-sm font-semibold text-brand-900">Ждут решения</div>
                <Link href="/applications" className="tap text-xs font-semibold text-brand-600 hover:underline">
                  все отклики
                </Link>
              </div>
              {pendingApplications.length === 0 ? (
                <div className="px-4 py-4 text-[13px] text-brand-400">Новых откликов нет.</div>
              ) : (
                <div className="divide-y divide-brand-50">
                  {pendingApplications.map((a) => (
                    <Link key={a.id} href={`/tasks/${a.taskId}#app-${a.id}`} className="flex items-center gap-2 px-4 py-2.5 hover:bg-brand-50/50">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-medium text-brand-900">{a.student.fullName}</div>
                        <div className="truncate text-xs text-brand-400">
                          {formatClassName(a.student.className)} · {a.task.title}
                        </div>
                      </div>
                      <span className={`badge shrink-0 ${applicationTone(a.status)}`}>{STAFF_APPLICATION_LABEL[a.status]}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="card hidden lg:block">
            <div className="flex items-center justify-between border-b border-brand-50 px-4 py-2.5">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-brand-900">
                Уведомления
                {unreadTotal > 0 && (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 pt-px text-[10px] font-bold leading-none text-white">
                    {unreadTotal > 9 ? "9+" : unreadTotal}
                  </span>
                )}
              </div>
              <Link href="/notifications" className="tap text-xs font-semibold text-brand-600 hover:underline">
                все уведомления
              </Link>
            </div>
            {unreadList.length === 0 ? (
              <div className="px-4 py-4 text-[13px] text-brand-400">Новых уведомлений нет.</div>
            ) : (
              <div className="divide-y divide-brand-50">
                {unreadList.map((n) => (
                  <Link key={n.id} href={`/notifications/${n.id}`} className="flex items-start gap-2 px-4 py-2.5 hover:bg-brand-50/50">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-medium text-brand-900">{n.title}</div>
                      <div className="line-clamp-2 text-xs text-brand-400">{n.body}</div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>        </div>
      </div>
    </AppShell>
  );
}
