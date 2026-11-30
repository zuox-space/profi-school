import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { Alert } from "@/components/ui";
import { AdminAlerts } from "@/components/AdminNav";
import { formatDate } from "@/lib/points";
import { ROLE_LABEL } from "@/lib/roles";
import { createStaffAction, resetStaffPasswordAction } from "@/app/actions/staff";
import { ClearStaffPassword } from "@/components/ClearStaffPassword";
import type { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

const ROLE_OPTIONS: Role[] = ["CURATOR", "ADMIN"];

export default async function AdminStaffPage({
  searchParams,
}: {
  searchParams: { ok?: string; error?: string };
}) {
  const admin = await requireAdmin();
  const [staff, pendingCount] = await Promise.all([
    prisma.user.findMany({
      where: { role: { in: ROLE_OPTIONS }, status: { in: ["ACTIVE", "BLOCKED"] } },
      orderBy: [{ role: "desc" }, { fullName: "asc" }],
    }),
    prisma.user.count({ where: { status: "PENDING" } }),
  ]);

  // разовый пароль живёт в короткоживущей cookie (не в адресной строке)
  const rawPassword = cookies().get("kp_staff_pwd")?.value;
  let oneTime: { password: string; who: string } | null = null;
  if (rawPassword) {
    try {
      const parsed = JSON.parse(decodeURIComponent(rawPassword)) as { password?: string; who?: string };
      if (parsed.password) oneTime = { password: parsed.password, who: parsed.who || "сотрудника" };
    } catch {
      oneTime = null;
    }
  }

  return (
    <AppShell user={admin} active="/admin/staff" pendingAdmin={pendingCount}>
      <PageHeader
        title="Сотрудники"
        subtitle="Сотрудники не регистрируются сами: аккаунт создаёт администратор. Пароль — разовый, шестизначный, при первом входе его нужно сменить."
      />

      {oneTime && <ClearStaffPassword />}
      {oneTime && (
        <div className="mb-4 rounded-xl border border-accent-300 bg-accent-50 p-4">
          <div className="text-sm font-semibold text-brand-900">Разовый пароль для {oneTime.who}</div>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <span className="rounded-lg bg-white px-4 py-2 font-mono text-2xl font-bold tracking-[0.3em] text-brand-900">
              {oneTime.password}
            </span>
            <span className="text-xs text-brand-600">
              Передайте сотруднику лично. Пароль показывается один раз, при первом входе система попросит его сменить.
            </span>
          </div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="card divide-y divide-brand-50 self-start">
          {staff.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-medium text-brand-900">{u.fullName}</span>
                  <span className="badge badge-blue">{ROLE_LABEL[u.role]}</span>
                  {u.mustChangePassword && <span className="badge badge-amber">пароль не сменён</span>}
                </div>
                <div className="text-xs text-brand-400">
                  {u.email}
                  {u.position ? ` · ${u.position}` : ""}
                  {u.externalId ? ` · ext: ${u.externalId}` : ""}
                  {u.maxId ? ` · MAX: ${u.maxId}` : ""}
                </div>
                <div className="text-xs text-brand-400">в системе с {formatDate(u.createdAt)}</div>
              </div>
              <form action={resetStaffPasswordAction}>
                <input type="hidden" name="userId" value={u.id} />
                <button className="tap text-xs font-semibold text-brand-600 hover:underline">новый пароль</button>
              </form>
            </div>
          ))}
        </div>

        <form action={createStaffAction} className="card card-pad space-y-2.5 self-start">
          <div className="text-sm font-semibold text-brand-900">Добавить сотрудника</div>
          <div>
            <label className="label" htmlFor="fullName">
              Фамилия и имя
            </label>
            <input id="fullName" name="fullName" required className="input" placeholder="Иванова Мария Петровна" />
          </div>
          <div>
            <label className="label" htmlFor="email">
              Рабочая почта
            </label>
            <input id="email" name="email" type="email" required className="input" placeholder="ivanova@sch1298.ru" />
          </div>
          <div>
            <label className="label" htmlFor="role">
              Роль
            </label>
            <select id="role" name="role" aria-label="Роль сотрудника" className="input" defaultValue="CURATOR">
              <option value="CURATOR">Куратор проекта</option>
              <option value="ADMIN">Администратор</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="position">
              Должность
            </label>
            <input id="position" name="position" className="input" placeholder="Куратор проекта «Добровольчество»" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="externalId">
                Внешний ID
              </label>
              <input id="externalId" name="externalId" className="input" placeholder="необязательно" />
            </div>
            <div>
              <label className="label" htmlFor="maxId">
                MAX ID
              </label>
              <input id="maxId" name="maxId" className="input" placeholder="необязательно" />
            </div>
          </div>
          <p className="text-xs leading-relaxed text-brand-400">
            Пароль сгенерируется автоматически (6 цифр) и будет показан один раз — передайте его сотруднику.
          </p>
          <button className="btn btn-primary w-full">Создать и выдать пароль</button>
        </form>
      </div>

      <Alert kind="ok">
        Пароли хранятся только в виде bcrypt-хэша: посмотреть старый нельзя, можно только выдать новый кнопкой «новый пароль».
      </Alert>
    </AppShell>
  );
}
