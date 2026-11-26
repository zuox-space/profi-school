import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { AdminAlerts } from "@/components/AdminNav";
import { Balance } from "@/components/ui";
import { formatPoints, formatDate } from "@/lib/points";
import { formatClassName } from "@/lib/classes";
import { ROLE_LABEL } from "@/lib/roles";
import { adjustPointsAction, blockUserAction, markStudentLeftAction, setRoleAction, updateUserAction } from "@/app/actions/admin";
import type { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

const ROLE_OPTIONS: Role[] = ["STUDENT", "CURATOR", "ADMIN"];

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: { ok?: string; error?: string; q?: string };
}) {
  const admin = await requireAdmin();
  const q = (searchParams.q || "").trim();

  const [pendingCount, users] = await Promise.all([
    prisma.user.count({ where: { status: "PENDING" } }),
    prisma.user.findMany({
      where: {
        status: { in: ["ACTIVE", "BLOCKED"] },
        ...(q
          ? { OR: [{ fullName: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] }
          : {}),
      },
      include: { classChanges: { orderBy: { createdAt: "desc" }, take: 4 } },
      orderBy: [{ role: "asc" }, { fullName: "asc" }],
      take: 60,
    }),
  ]);

  return (
    <AppShell user={admin} active="/admin/users" pendingAdmin={pendingCount}>
      <PageHeader
        title="Пользователи и роли"
        subtitle="Профиль, класс, роли, привязки к внешним системам и корректировка КП. Смена класса пишется в историю."
      />

      <form className="mb-3 flex gap-2" action="/admin/users">
        <input name="q" defaultValue={q} className="input w-64 py-1.5 text-[13px]" placeholder="Поиск по имени или e-mail" />
        <button className="btn btn-ghost">Найти</button>
      </form>

      <div className="space-y-2.5">
        {users.map((u) => (
          <div key={u.id} className="card p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-brand-900">{u.fullName}</span>
                  <span className="badge badge-blue">{ROLE_LABEL[u.role]}</span>
                  {u.className && <span className="badge">{formatClassName(u.className)}</span>}
                  {u.status === "BLOCKED" && <span className="badge badge-red">заблокирован</span>}
                  {u.leftAt && <span className="badge badge-amber">выбыл</span>}
                </div>
                <div className="text-xs text-brand-400">
                  {u.email}
                  {u.position ? ` · ${u.position}` : ""}
                  {u.externalId ? ` · ext: ${u.externalId}` : ""}
                  {u.maxId ? ` · MAX: ${u.maxId}` : ""}
                </div>
              </div>

              <Balance value={u.balance} size={22} />

              <form action={setRoleAction} className="flex items-center gap-1.5">
                <input type="hidden" name="userId" value={u.id} />
                <select name="role" aria-label="Роль пользователя" defaultValue={u.role} className="input w-36 py-1 text-xs">
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </select>
                <button className="tap text-xs font-semibold text-brand-600 hover:underline">роль</button>
              </form>

              {u.role === "STUDENT" && (
                <form action={markStudentLeftAction}>
                  <input type="hidden" name="userId" value={u.id} />
                  <input type="hidden" name="back" value={u.leftAt ? "1" : "0"} />
                  <button className="tap text-xs font-semibold text-amber-700 hover:underline">
                    {u.leftAt ? "вернуть в школу" : "выбыл из школы"}
                  </button>
                </form>
              )}

              <form action={blockUserAction}>
                <input type="hidden" name="userId" value={u.id} />
                <input type="hidden" name="action" value={u.status === "BLOCKED" ? "unblock" : "block"} />
                <button className="tap text-xs font-semibold text-rose-600 hover:underline">
                  {u.status === "BLOCKED" ? "разблокировать" : "заблокировать"}
                </button>
              </form>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs">
              <details>
                <summary className="tap cursor-pointer font-semibold text-brand-600">профиль и класс</summary>
                <form action={updateUserAction} className="mt-2 grid gap-2 rounded-lg border border-brand-100 p-3 sm:grid-cols-2 lg:grid-cols-4">
                  <input type="hidden" name="userId" value={u.id} />
                  <div>
                    <label className="label text-xs">Фамилия и имя</label>
                    <input name="fullName" defaultValue={u.fullName} className="input py-1.5 text-[13px]" />
                  </div>
                  {u.role === "STUDENT" && (
                    <div>
                      <label className="label text-xs">Класс</label>
                      <input name="className" defaultValue={u.className || ""} placeholder="10А" className="input py-1.5 text-[13px]" />
                    </div>
                  )}
                  <div>
                    <label className="label text-xs">Должность / примечание</label>
                    <input name="position" defaultValue={u.position || ""} className="input py-1.5 text-[13px]" />
                  </div>
                  <div>
                    <label className="label text-xs">Внешний ID</label>
                    <input name="externalId" defaultValue={u.externalId || ""} className="input py-1.5 text-[13px]" placeholder="2026-00123" />
                  </div>
                  <div>
                    <label className="label text-xs">MAX ID</label>
                    <input name="maxId" defaultValue={u.maxId || ""} className="input py-1.5 text-[13px]" placeholder="123456789" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label text-xs">Причина смены класса (в историю)</label>
                    <input name="reason" className="input py-1.5 text-[13px]" placeholder="перевод в другой класс" />
                  </div>
                  <div className="flex items-end">
                    <button className="btn btn-primary px-3 py-2 text-xs">сохранить</button>
                  </div>
                </form>

                {u.classChanges.length > 0 && (
                  <div className="mt-2 rounded-lg border border-brand-100 p-3">
                    <div className="text-xs font-semibold text-brand-800">История класса</div>
                    <ul className="mt-1.5 space-y-1 text-xs text-brand-500">
                      {u.classChanges.map((c) => (
                        <li key={c.id}>
                          {formatDate(c.createdAt)}: {c.fromClass ? formatClassName(c.fromClass) : "—"} → {formatClassName(c.toClass)}
                          {c.reason ? ` · ${c.reason}` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </details>

              <details>
                <summary className="tap cursor-pointer font-semibold text-brand-600">начислить / списать</summary>
                <form action={adjustPointsAction} className="mt-2 flex flex-wrap items-center gap-1.5">
                  <input type="hidden" name="userId" value={u.id} />
                  <input name="amount" type="number" className="input w-20 min-w-0 py-1 text-xs" placeholder="±КП" />
                  <input name="comment" className="input min-w-0 flex-1 py-1 text-xs sm:w-36 sm:flex-none" placeholder="комментарий" />
                  <button className="btn btn-ghost min-h-[32px] px-2 py-1.5 text-xs">ок</button>
                </form>
              </details>

              <span className="text-xs text-brand-400">заработано {formatPoints(u.totalEarned)}</span>
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
