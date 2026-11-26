import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { AdminAlerts } from "@/components/AdminNav";
import { RoleTag, UserBadge } from "@/components/ui";
import { formatDate } from "@/lib/points";
import { formatClassName } from "@/lib/classes";
import { ROLE_LABEL } from "@/lib/roles";
import { approveUserAction, rejectUserAction } from "@/app/actions/admin";
import type { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

const ROLE_OPTIONS: Role[] = ["STUDENT", "CURATOR", "ADMIN"];

export default async function AdminRequestsPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const admin = await requireAdmin();
  const pending = await prisma.user.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" } });

  return (
    <AppShell user={admin} active="/admin/requests" pendingAdmin={pending.length}>
      <PageHeader
        title="Заявки на регистрацию"
        subtitle="Проверьте данные и подтвердите аккаунт. На этом шаге можно исправить ФИО и класс — дальше это делается в разделе «Пользователи»."
      />

      {pending.length === 0 ? (
        <div className="card p-6 text-sm text-brand-400">Новых заявок нет.</div>
      ) : (
        <div className="space-y-2.5">
          {pending.map((u) => (
            <div key={u.id} className="card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-brand-900">{u.fullName}</span>
                <RoleTag role={u.role} />
                <UserBadge status={u.status} />
                <span className="text-xs text-brand-400">заявка от {formatDate(u.createdAt)}</span>
              </div>
              <div className="mt-0.5 truncate text-[13px] text-brand-500">
                {u.email}
                {u.className ? ` · ${formatClassName(u.className)}` : ""}
                {u.position ? ` · ${u.position}` : ""}
              </div>

              <div className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-end">
                <form action={approveUserAction} className="grid gap-2 sm:grid-cols-2 xl:flex xl:items-end">
                  <input type="hidden" name="userId" value={u.id} />
                  <div className="min-w-0">
                    <label className="label text-xs">Фамилия и имя</label>
                    <input name="fullName" defaultValue={u.fullName} className="input py-1.5 text-[13px]" />
                  </div>
                  {u.role === "STUDENT" && (
                    <div className="w-24">
                      <label className="label text-xs">Класс</label>
                      <input name="className" defaultValue={u.className || ""} placeholder="10А" className="input py-1.5 text-[13px]" />
                    </div>
                  )}
                  <div className="w-40">
                    <label className="label text-xs">Роль</label>
                    <select name="role" aria-label="Роль пользователя" defaultValue={u.role} className="input py-1.5 text-[13px]">
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABEL[r]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button className="btn btn-primary shrink-0">Подтвердить</button>
                </form>

                <form action={rejectUserAction} className="flex items-end gap-2">
                  <input type="hidden" name="userId" value={u.id} />
                  <div className="min-w-0 flex-1 xl:w-40 xl:flex-none">
                    <label className="label text-xs">Причина отказа</label>
                    <input name="note" className="input py-1.5 text-[13px]" placeholder="например: другая школа" />
                  </div>
                  <button className="btn btn-danger shrink-0">Отклонить</button>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
