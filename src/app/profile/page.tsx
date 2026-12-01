import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { Alert, RoleTag } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { changePasswordAction, updateAvatarAction, updateProfileAction } from "@/app/actions/profile";
import { PasswordModal } from "@/components/PasswordModal";
import { AvatarModal } from "@/components/AvatarModal";
import { ROLE_LABEL } from "@/lib/roles";
import { formatClassName } from "@/lib/classes";
import { logoutAction } from "@/app/actions/auth";

export const dynamic = "force-dynamic";

const LINKS = [
  { href: "/history", label: "История начислений", icon: "chart" as const, hint: "за что и кто начислил" },
  { href: "/my-awards", label: "Мои награды и коды", icon: "gift" as const, hint: "коды получения" },
  { href: "/rules", label: "Правила платформы", icon: "clipboard" as const, hint: "как всё работает" },
  { href: "/terms", label: "Пользовательское соглашение", icon: "shield" as const, hint: "документы" },
  { href: "/support", label: "Поддержка", icon: "chat" as const, hint: "написать куратору" },
];

export default async function ProfilePage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const user = await requireUser();
  const isStudent = user.role === "STUDENT";
  const errors: Record<string, string> = {
    short: "Новый пароль должен быть не короче 6 символов.",
    mismatch: "Пароли не совпадают.",
    "wrong-current": "Текущий пароль указан неверно.",
  };

  return (
    <AppShell user={user} active="/profile">
      <PageHeader
        title="Профиль"
        subtitle="Личные данные, публичность в рейтинге и безопасность аккаунта."

      />


      <div className="grid gap-4 lg:grid-cols-12">
        {/* левая колонка: карточка профиля и быстрый доступ */}
        <div className="min-w-0 space-y-4 lg:col-span-5">
        <section className="card overflow-hidden">
          <div className="relative z-0 overflow-hidden bg-gradient-to-br from-brand-800 via-brand-700 to-brand-900 px-5 pb-14 pt-5 text-white">
            <div className="hero-grid absolute inset-0 opacity-50" />
            <div className="relative flex items-start gap-4">
              <AvatarModal action={updateAvatarAction} name="avatar">
                <span className="group relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white/15 text-2xl font-bold ring-1 ring-white/25">
                  {user.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={user.avatarUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  ) : (
                    user.fullName.slice(0, 1)
                  )}
                  <span className="absolute inset-x-0 bottom-0 bg-brand-900/70 py-0.5 text-center text-[9px] font-semibold text-white opacity-0 transition group-hover:opacity-100">
                    фото
                  </span>
                </span>
              </AvatarModal>
              <div className="min-w-0">
                <div className="truncate text-lg font-semibold leading-tight">{user.fullName}</div>
                <div className="truncate text-[13px] text-brand-200">{user.email}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="badge bg-white/15 text-white">{ROLE_LABEL[user.role]}</span>
                  {isStudent && user.className && <span className="badge bg-white/15 text-white">{formatClassName(user.className)}</span>}
                  {user.position && <span className="badge bg-white/15 text-white">{user.position}</span>}
                </div>
              </div>
            </div>
          </div>

          <dl className="space-y-2 border-t border-brand-100 px-5 py-4 text-[13px]">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-brand-500">Класс</dt>
              <dd className="font-medium text-brand-900">{isStudent ? formatClassName(user.className) : "—"}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-brand-500">Внешний ID</dt>
              <dd className="font-medium text-brand-900">{user.externalId || "не задан"}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-brand-500">MAX ID</dt>
              <dd className="font-medium text-brand-900">{user.maxId || "не привязан"}</dd>
            </div>
          </dl>
        </section>

          <section className="card overflow-hidden">
            <div className="border-b border-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-900">Быстрый доступ</div>
            <div className="divide-y divide-brand-50">
              {LINKS.filter((l) => isStudent || (l.href !== "/history" && l.href !== "/my-awards")).map((l) => (
                <Link key={l.href} href={l.href} className="flex items-center gap-3 px-4 py-2.5 hover:bg-brand-50/60">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                    <Icon name={l.icon} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium text-brand-900">{l.label}</div>
                    <div className="truncate text-[11px] text-brand-400">{l.hint}</div>
                  </div>
                  <span className="text-brand-300">›</span>
                </Link>
              ))}
            </div>
          </section>
        </div>

        {/* настройки / ссылки */}
        <div className="space-y-4 lg:col-span-7">
          {isStudent && (
            <form action={updateProfileAction} className="card card-pad space-y-4">
              <div>
                <div className="text-sm font-semibold text-brand-900">Публичный профиль</div>
                <p className="mt-0.5 text-xs text-brand-500">Так вас видят другие ученики в рейтинге.</p>
              </div>
              <div>
                <label className="label" htmlFor="nickname">
                  Псевдоним в рейтинге
                </label>
                <input id="nickname" name="nickname" className="input" defaultValue={user.nickname || ""} placeholder="Иван И." />
                <p className="mt-1 text-xs text-brand-400">Фамилия в рейтинге не показывается — только псевдоним.</p>
              </div>
              <label className="flex items-start gap-3 rounded-xl bg-brand-50 px-4 py-3">
                <input type="checkbox" name="hideFromRating" defaultChecked={user.hideFromRating} className="mt-0.5 h-4 w-4 rounded border-brand-300" />
                <span className="text-sm text-brand-700">
                  Скрыть меня из публичного рейтинга
                  <span className="mt-0.5 block text-xs text-brand-400">Куратор по-прежнему увидит ваши дела и баллы.</span>
                </span>
              </label>
              <button className="btn btn-primary">Сохранить</button>
            </form>
          )}

          <section className="card card-pad space-y-2">
            <div className="text-sm font-semibold text-brand-900">Безопасность</div>
            <p className="text-xs text-brand-500">Пароль меняется сразу, остальные сессии продолжат работать до истечения токена.</p>
            <div className="grid gap-2 sm:grid-cols-2 [&>div>button]:w-full [&>form>button]:w-full">
              <div>
                <PasswordModal action={changePasswordAction} requiresChange={user.mustChangePassword} />
              </div>
              <form action={logoutAction}>
                <button className="btn btn-ghost justify-center gap-2 text-rose-600">
                  <Icon name="logout" className="h-4 w-4" /> Выйти из аккаунта
                </button>
              </form>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
