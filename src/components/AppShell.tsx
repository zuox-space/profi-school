import Link from "next/link";
import type { User } from "@prisma/client";
import { BrandMark, Logo } from "@/components/Logo";
import { Coin, Icon, type IconName } from "@/components/Icon";
import { prisma } from "@/lib/db";
import { logoutAction } from "@/app/actions/auth";
import { ROLE_LABEL, canIssue, canVerify, isAdmin } from "@/lib/roles";
import { formatPoints } from "@/lib/points";
import { getLevels, levelForWith } from "@/lib/levels";
import { BalanceLive } from "@/components/realtime/BalanceLive";
import { NavBadgeLive } from "@/components/realtime/NavBadgeLive";
import { InboxLive } from "@/components/realtime/InboxLive";

type NavItem = { href: string; label: string; icon: IconName; show: boolean; count?: number };
type AdminItem = { href: string; label: string; icon: IconName; count?: number };

export async function AppShell({
  user,
  active,
  children,
  pendingAdmin,
}: {
  user: User;
  active: string;
  children: React.ReactNode;
  pendingAdmin?: number;
}) {
  const [pendingUsers, pendingVerification] = await Promise.all([
    isAdmin(user.role) ? prisma.user.count({ where: { status: "PENDING" } }) : 0,
    canVerify(user.role) ? prisma.taskApplication.count({ where: { status: "SUBMITTED" } }) : 0,
  ]);

  const allItems: NavItem[] = [
    { href: "/dashboard", label: "Кабинет", icon: "home", show: true },
    { href: "/tasks", label: "Задания школы", icon: "clipboard", show: true },
    { href: "/applications", label: "Отклики", icon: "users", show: canVerify(user.role), count: pendingVerification },
    { href: "/my-history", label: "История выполнения", icon: "chart", show: user.role === "STUDENT" },
  ];
  const items = allItems.filter((i) => i.show);

  const adminItems: AdminItem[] = isAdmin(user.role)
    ? [
        { href: "/admin/requests", label: "Заявки", icon: "users", count: pendingAdmin ?? pendingUsers },
        { href: "/admin/users", label: "Пользователи", icon: "user" },
        { href: "/admin/staff", label: "Сотрудники", icon: "shield" },
        { href: "/admin/categories", label: "Категории", icon: "chart" },
        { href: "/admin/levels", label: "Уровни", icon: "trophy" },
      ]
    : [];

  const levels = await getLevels();
  const [unreadNotifications, unreadSupport] = await Promise.all([
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    user.role === "STUDENT"
      ? prisma.supportMessage.count({ where: { readAt: null, fromStaff: true, thread: { userId: user.id } } })
      : prisma.supportMessage.count({ where: { readAt: null, fromStaff: false } }),
  ]);
  const level = levelForWith(user.totalEarned, levels);

  return (
    <div className="min-h-screen bg-mist">
      <div className="mx-auto flex min-h-screen w-full max-w-[1560px]">
        {/* сайдбар */}
        <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col bg-gradient-to-b from-brand-800 to-brand-900 px-3 py-5 md:flex">
          <Link href="/dashboard" className="mb-5 block px-2">
            <BrandMark light />
          </Link>

          <nav className="scroll-hidden nav-fade flex flex-1 flex-col gap-0.5 overflow-y-auto">
            <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-brand-300">Основное</div>
            {items.map((item) => (
              <Link key={item.href} href={item.href} className={`nav-link ${active === item.href ? "nav-link-active" : ""}`}>
                <Icon name={item.icon} className="h-[17px] w-[17px]" />
                <span className="flex-1">{item.label}</span>
                {typeof item.count === "number" && item.count > 0 && (
                  <span className="rounded-full bg-accent-500 px-1.5 text-xs font-bold text-white">
                    {item.count > 9 ? "9+" : item.count}
                  </span>
                )}
              </Link>
            ))}

            <div className="mt-2.5 border-t border-white/10 pt-2.5">
              <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-brand-300">Награды</div>
              <div className="flex flex-col gap-0.5">
                <Link href="/marketplace" className={`flex min-h-[32px] items-center gap-2 rounded-md px-3 py-1 text-[12.5px] transition ${active === "/marketplace" ? "bg-white/15 font-medium text-white" : "text-brand-200 hover:bg-white/10 hover:text-white"}`}>
                  <Icon name="gift" className="h-3.5 w-3.5 opacity-70" /> Маркетплейс
                </Link>
                {user.role === "STUDENT" && (
                  <Link href="/history" className={`flex min-h-[32px] items-center gap-2 rounded-md px-3 py-1 text-[12.5px] transition ${active === "/history" ? "bg-white/15 font-medium text-white" : "text-brand-200 hover:bg-white/10 hover:text-white"}`}>
                    <Icon name="chart" className="h-3.5 w-3.5 opacity-70" /> История начислений
                  </Link>
                )}
                {user.role === "STUDENT" && (
                  <Link href="/my-awards" className={`flex min-h-[32px] items-center gap-2 rounded-md px-3 py-1 text-[12.5px] transition ${active === "/my-awards" ? "bg-white/15 font-medium text-white" : "text-brand-200 hover:bg-white/10 hover:text-white"}`}>
                    <Icon name="gift" className="h-3.5 w-3.5 opacity-70" /> Мои награды
                  </Link>
                )}
                {canIssue(user.role) && (
                  <>
    
                    <Link href="/admin/redemptions" className={`flex min-h-[32px] items-center gap-2 rounded-md px-3 py-1 text-[12.5px] transition ${active === "/admin/redemptions" ? "bg-white/15 font-medium text-white" : "text-brand-200 hover:bg-white/10 hover:text-white"}`}>
                      <Icon name="check" className="h-3.5 w-3.5 opacity-70" /> Выдача наград
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="mt-2.5 border-t border-white/10 pt-2.5">
              <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-brand-300">Аналитика</div>
              <div className="flex flex-col gap-0.5">
                <Link href="/rating" className={`flex min-h-[32px] items-center gap-2 rounded-md px-3 py-1 text-[12.5px] transition ${active === "/rating" ? "bg-white/15 font-medium text-white" : "text-brand-200 hover:bg-white/10 hover:text-white"}`}>
                  <Icon name="trophy" className="h-3.5 w-3.5 opacity-70" /> Рейтинг
                </Link>
                {canVerify(user.role) && (
                  <Link href="/reports" className={`flex min-h-[32px] items-center gap-2 rounded-md px-3 py-1 text-[12.5px] transition ${active === "/reports" ? "bg-white/15 font-medium text-white" : "text-brand-200 hover:bg-white/10 hover:text-white"}`}>
                    <Icon name="chart" className="h-3.5 w-3.5 opacity-70" /> Отчёты
                  </Link>
                )}
              </div>
            </div>

            {adminItems.length > 0 && (
              <div className="mt-2.5 border-t border-white/10 pt-2.5">
                <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-brand-300">Администрирование</div>
                <div className="flex flex-col gap-0.5">
                  {adminItems.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex min-h-[32px] items-center justify-between rounded-md px-3 py-1 text-[12.5px] transition ${
                        active === item.href ? "bg-white/15 font-medium text-white" : "text-brand-200 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-2"><Icon name={item.icon} className="h-3.5 w-3.5 opacity-70" />{item.label}</span>
                      {item.href === "/admin/requests" ? (
                        <NavBadgeLive kind="pendingUsers" initial={pendingUsers} />
                      ) : item.href === "/applications" ? (
                        <NavBadgeLive kind="pendingVerification" initial={pendingVerification} />
                      ) : typeof item.count === "number" && item.count > 0 ? (
                        <span className="rounded-full bg-accent-500 px-1.5 text-xs font-bold text-white">{item.count}</span>
                      ) : null}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-2.5 border-t border-white/10 pt-2.5">
              <Link href="/rules" className={`flex min-h-[32px] items-center gap-2 rounded-md px-3 py-1 text-[12.5px] transition ${active === "/rules" ? "bg-white/15 font-medium text-white" : "text-brand-200 hover:bg-white/10 hover:text-white"}`}>
                <Icon name="clipboard" className="h-3.5 w-3.5 opacity-70" /> Правила
              </Link>
              <Link href="/support" className={`flex min-h-[32px] items-center gap-2 rounded-md px-3 py-1 text-[12.5px] transition ${active === "/support" ? "bg-white/15 font-medium text-white" : "text-brand-200 hover:bg-white/10 hover:text-white"}`}>
                <Icon name="chat" className="h-3.5 w-3.5 opacity-70" /> Поддержка
              </Link>
              <Link href="/profile" className={`flex min-h-[32px] items-center gap-2 rounded-md px-3 py-1 text-[12.5px] transition ${active === "/profile" ? "bg-white/15 font-medium text-white" : "text-brand-200 hover:bg-white/10 hover:text-white"}`}>
                <Icon name="user" className="h-3.5 w-3.5 opacity-70" /> Профиль
              </Link>
            </div>
          </nav>

          <div className="mt-4 rounded-xl bg-white/10 p-2.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-sm font-bold text-white">
                {user.fullName.slice(0, 1)}
              </div>
              <div className="min-w-0">
                <div className="truncate text-[13px] font-semibold text-white">{user.fullName}</div>
                <div className="truncate text-xs text-brand-200">
                  {ROLE_LABEL[user.role]}
                  {user.className ? ` · ${user.className}` : ""}
                </div>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between rounded-lg bg-brand-900/40 px-2 py-1.5">
              {user.role === "STUDENT" ? (
                <>
                  <div className="flex items-center gap-1 rounded-lg bg-white px-1.5 py-0.5">
                    <Coin size={22} label={false} />
                    <BalanceLive initial={user.balance} className="whitespace-nowrap text-[13px] font-bold leading-none text-brand-800" />
                    <span className="text-[9px] font-bold uppercase leading-none text-brand-500">КП</span>
                  </div>
                  <span className="text-xs text-brand-200">
                    {level.icon} {level.name}
                  </span>
                </>
              ) : (
                <span className="text-xs font-medium text-brand-200">{ROLE_LABEL[user.role]} · доступ по роли</span>
              )}
            </div>
            <form action={logoutAction} className="mt-1">
              <button className="flex w-full items-center justify-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-brand-200 transition hover:bg-white/10 hover:text-white">
                <Icon name="logout" className="h-3.5 w-3.5" />
                Выйти
              </button>
            </form>
          </div>
        </aside>

        {/* контент */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* мобильная шапка */}
          <header className="sticky top-0 z-20 border-b border-brand-100 bg-white md:hidden">
            <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
              <Link href="/dashboard" className="flex min-w-0 shrink items-center py-0.5">
                <BrandMark />
              </Link>

              <div className="flex shrink-0 items-center gap-1.5">
                {user.role === "STUDENT" && (
                  <Link
                    href="/history"
                    className="flex h-8 items-center gap-1 rounded-lg bg-accent-50 px-2 ring-1 ring-accent-200 transition hover:bg-accent-100"
                    aria-label="Баланс и история начислений"
                  >
                    <Coin size={20} label={false} />
                    <BalanceLive initial={user.balance} className="whitespace-nowrap text-[12px] font-bold leading-none text-brand-800" />
                    <span className="text-[9px] font-bold uppercase leading-none text-accent-700">КП</span>
                  </Link>
                )}

                <Link
                  href="/notifications"
                  className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-brand-200 text-brand-600"
                  aria-label={unreadNotifications > 0 ? `Уведомления: ${unreadNotifications} непрочитанных` : "Уведомления"}
                >
                  <Icon name="bell" className="h-4 w-4" />
                  <InboxLive kind="notifications" initial={unreadNotifications} variant="dot" />
                </Link>

                <Link href="/profile" className="flex h-8 items-center gap-1.5 rounded-lg border border-brand-200 pl-1 pr-2 text-brand-700" aria-label="Профиль">
                  <span className="flex items-center justify-center overflow-hidden rounded-full bg-brand-100 text-[10px] font-bold text-brand-700" style={{ height: 22, width: 22 }}>
                    {user.fullName.slice(0, 1)}
                  </span>
                  <span className="text-[11px] font-semibold">Профиль</span>
                </Link>
              </div>
            </div>
</header>

          <main className="mx-auto w-full max-w-[1180px] px-4 pb-24 pt-4 sm:px-6 lg:px-8 lg:pb-7 lg:pt-7">
            {user.mustChangePassword && (
              <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-[13px] text-amber-900">
                <span className="font-semibold">Вы вошли с разовым паролем.</span>
                <Link href="/profile#password" className="font-semibold underline">
                  Смените пароль
                </Link>
                <span className="text-amber-700">до того, как начнёте работу.</span>
              </div>
            )}
            {children}
          </main>
        </div>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-brand-100 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Основная навигация">
        <div className="mx-auto flex max-w-[1180px] items-stretch">
          {(user.role === "STUDENT"
            ? [
                { href: "/dashboard", label: "Кабинет", icon: "home" as const },
                { href: "/tasks", label: "Задания", icon: "clipboard" as const },
                { href: "/marketplace", label: "Маркетплейс", icon: "gift" as const },
              ]
            : [
                { href: "/dashboard", label: "Кабинет", icon: "home" as const },
                { href: "/tasks", label: "Задания", icon: "clipboard" as const },
                { href: "/marketplace", label: "Награды", icon: "gift" as const },
                { href: "/support", label: "Поддержка", icon: "chat" as const, badge: unreadSupport },
                { href: "/notifications", label: "События", icon: "bell" as const, badge: unreadNotifications },
              ]
          ).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium ${
                active === item.href ? "text-brand-700" : "text-brand-400"
              }`}
            >
              <span className="relative">
                <Icon name={item.icon} className="h-[19px] w-[19px]" />
                {item.href === "/notifications" ? (
                  <span className="absolute -right-1.5 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-rose-600 px-1 pb-px text-[9px] font-bold leading-none text-white">
                    <InboxLive kind="notifications" initial={unreadNotifications} variant="count" />
                  </span>
                ) : item.href === "/support" ? (
                  <span className="absolute -right-1.5 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-rose-600 px-1 pb-px text-[9px] font-bold leading-none text-white">
                    <InboxLive kind="support" initial={unreadSupport} variant="count" />
                  </span>
                ) : "badge" in item && (item.badge ?? 0) > 0 ? (
                  <span className="absolute -right-1.5 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-rose-600 px-1 pb-px text-[9px] font-bold leading-none text-white">
                    {(item.badge ?? 0) > 9 ? "9+" : item.badge}
                  </span>
                ) : null}
              </span>
              {item.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-bold tracking-tight text-brand-900 sm:text-[22px]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-brand-500">{subtitle}</p>}
      </div>
      {action}
    </div>


  );
}
