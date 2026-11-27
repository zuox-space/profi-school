import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/ui";
import { formatPoints } from "@/lib/points";
import { formatClassName } from "@/lib/classes";
import { ROLE_LABEL } from "@/lib/roles";

export const dynamic = "force-dynamic";

/** Компактный список пользователей: всё редактирование — на странице профиля. */
export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: { q?: string };
}) {
  const admin = await requireAdmin();
  const q = (searchParams.q || "").trim();

  const [pendingCount, users, total] = await Promise.all([
    prisma.user.count({ where: { status: "PENDING" } }),
    prisma.user.findMany({
      where: {
        status: { in: ["ACTIVE", "BLOCKED"] },
        ...(q
          ? { OR: [{ fullName: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] }
          : {}),
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        status: true,
        className: true,
        position: true,
        balance: true,
        leftAt: true,
        externalId: true,
        maxId: true,
      },
      orderBy: [{ role: "asc" }, { fullName: "asc" }],
      take: 100,
    }),
    prisma.user.count({ where: { status: { in: ["ACTIVE", "BLOCKED"] } } }),
  ]);

  return (
    <AppShell user={admin} active="/admin/users" pendingAdmin={pendingCount}>
      <PageHeader
        title="Пользователи и роли"
        subtitle="Профиль, роль, привязки и курпоинты — в карточке пользователя. Откройте её, чтобы изменить данные."
      />

      <form action="/admin/users" className="mb-3 flex items-center gap-2">
        <input
          name="q"
          defaultValue={q}
          aria-label="Поиск по имени или e-mail"
          className="input h-9 w-full max-w-xs py-1.5 text-[13px]"
          placeholder="Поиск по имени или e-mail"
        />
        <button className="tap h-9 shrink-0 rounded-lg border border-brand-200 px-3 text-[12.5px] font-semibold text-brand-700 hover:bg-brand-50">
          Найти
        </button>
        {q && (
          <Link href="/admin/users" className="tap text-[12px] font-semibold text-brand-500 hover:underline">
            сбросить
          </Link>
        )}
        <span className="ml-auto text-[11px] text-brand-400">
          всего: {total}
          {q ? ` · найдено: ${users.length}` : ""}
        </span>
      </form>

      {users.length === 0 ? (
        <EmptyState
          title={q ? "Никого не нашли" : "Пользователей пока нет"}
          text={q ? "Попробуйте другое имя или e-mail." : "Заявки на регистрацию приходят в раздел «Заявки»."}
        />
      ) : (
        <div className="card divide-y divide-brand-50">
          {users.map((user) => (
            <Link
              key={user.id}
              href={`/admin/users/${user.id}`}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2.5 transition hover:bg-brand-50/60"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[12px] font-bold text-brand-700">
                {user.fullName.slice(0, 1)}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate text-[13px] font-semibold text-brand-900">{user.fullName}</span>
                  {user.leftAt && <span className="badge badge-gray">выбыл</span>}
                  {user.status === "BLOCKED" && <span className="badge badge-red">заблокирован</span>}
                </div>
                <div className="truncate text-[11.5px] text-brand-400">
                  {user.email}
                  {user.role === "STUDENT" && user.className ? ` · ${formatClassName(user.className)}` : ""}
                  {user.position ? ` · ${user.position}` : ""}
                  {user.externalId || user.maxId ? " · есть привязки" : ""}
                </div>
              </div>

              <span className="badge badge-blue shrink-0">{ROLE_LABEL[user.role]}</span>

              {user.role === "STUDENT" ? (
                <span className="w-16 shrink-0 text-right text-[12px] font-semibold text-brand-800">{formatPoints(user.balance)} КП</span>
              ) : (
                <span className="w-16 shrink-0 text-right text-[11px] text-brand-300">—</span>
              )}

              <span className="shrink-0 text-[11.5px] font-semibold text-brand-600">Открыть →</span>
            </Link>
          ))}
        </div>
      )}

      <p className="mt-3 text-[11px] text-brand-400">
        Сотрудникам курпоинты не показываются — они не участвуют в обмене наград. Откройте профиль, чтобы начислить или списать
        КП, сменить роль и привязки к внешней системе и MAX.
      </p>
    </AppShell>
  );
}
