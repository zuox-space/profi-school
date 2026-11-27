import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { formatDate, formatDateTime, formatPoints } from "@/lib/points";
import { formatClassName } from "@/lib/classes";
import { ROLE_LABEL } from "@/lib/roles";
import { adjustPointsAction, blockUserAction, markStudentLeftAction, setRoleAction, updateUserAction } from "@/app/actions/admin";
import type { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

const ROLE_OPTIONS: Role[] = ["STUDENT", "CURATOR", "ADMIN"];

const OK_MESSAGES: Record<string, string> = {
  updated: "Профиль сохранён.",
  role: "Роль изменена.",
  adjust: "Курпоинты обновлены.",
  status: "Статус доступа изменён.",
  left: "Ученик отмечен как выбывший.",
  returned: "Ученик снова в школе.",
};

const ERROR_MESSAGES: Record<string, string> = {
  "class-format": "Класс указывается как 5, 7 или 10А.",
  amount: "Укажите сумму начисления или списания.",
  negative: "Списание больше баланса — баланс не может быть отрицательным.",
  "self-role": "Нельзя менять роль самому себе.",
  "self-block": "Нельзя заблокировать самого себя.",
  "not-found": "Пользователь не найден.",
};

const TYPE_LABEL: Record<string, string> = {
  ACCRUAL: "Начисление за задание",
  BONUS: "Бонус",
  SPEND: "Обмен на награду",
  ADJUSTMENT: "Корректировка",
  PENALTY: "Штраф",
};

/** Карточка пользователя: профиль, роль, доступ, привязки и курпоинты. */
export default async function AdminUserPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { ok?: string; error?: string };
}) {
  const admin = await requireAdmin();
  const user = await prisma.user.findUnique({
    where: { id: params.id },
    include: {
      classChanges: { orderBy: { createdAt: "desc" }, take: 5 },
      transactions: { orderBy: { createdAt: "desc" }, take: 12 },
      _count: { select: { applications: true, redemptions: true } },
    },
  });
  if (!user) notFound();

  const isStudent = user.role === "STUDENT";
  const spent = user.totalEarned - user.balance;
  const okMessage = searchParams.ok ? OK_MESSAGES[searchParams.ok] : null;
  const errorMessage = searchParams.error ? ERROR_MESSAGES[searchParams.error] || searchParams.error : null;

  return (
    <AppShell user={admin} active="/admin/users">
      <div className="mb-3">
        <Link href="/admin/users" className="text-[12.5px] font-medium text-brand-500 hover:text-brand-700">
          ← К списку пользователей
        </Link>
      </div>

      <PageHeader
        title={user.fullName}
        subtitle={[
          ROLE_LABEL[user.role],
          isStudent && user.className ? formatClassName(user.className) : user.position,
          user.email,
          user.leftAt ? "выбыл из школы" : user.status === "BLOCKED" ? "заблокирован" : "активен",
        ]
          .filter(Boolean)
          .join(" · ")}
      />

      {(okMessage || errorMessage) && (
        <div
          className={`mb-3 rounded-xl border px-3.5 py-2.5 text-[12.5px] ${
            errorMessage ? "border-rose-200 bg-rose-50 text-rose-800" : "border-accent-200 bg-accent-50 text-accent-800"
          }`}
        >
          {errorMessage || okMessage}
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* профиль */}
        <div className="space-y-3">
          <form action={updateUserAction} className="card card-pad space-y-2.5">
            <input type="hidden" name="userId" value={user.id} />
            <div className="text-[13px] font-semibold text-brand-900">Профиль</div>

            <label className="block">
              <span className="label text-xs">ФИО</span>
              <input name="fullName" defaultValue={user.fullName} required className="input py-1.5 text-[13px]" />
            </label>

            <div className="grid gap-2 sm:grid-cols-2">
              {isStudent ? (
                <label className="block">
                  <span className="label text-xs">Класс</span>
                  <input name="className" defaultValue={user.className || ""} className="input py-1.5 text-[13px]" placeholder="10А" />
                </label>
              ) : (
                <label className="block">
                  <span className="label text-xs">Должность</span>
                  <input name="position" defaultValue={user.position || ""} className="input py-1.5 text-[13px]" placeholder="Куратор проекта" />
                </label>
              )}
              <label className="block">
                <span className="label text-xs">E-mail</span>
                <input value={user.email} readOnly disabled className="input py-1.5 text-[13px] opacity-70" />
              </label>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <label className="block">
                <span className="label text-xs">Внешний ID (школьная БД)</span>
                <input name="externalId" defaultValue={user.externalId || ""} className="input py-1.5 text-[13px]" placeholder="SCH-1298-0001" />
              </label>
              <label className="block">
                <span className="label text-xs">ID в MAX</span>
                <input name="maxId" defaultValue={user.maxId || ""} className="input py-1.5 text-[13px]" placeholder="max-id пользователя" />
              </label>
            </div>

            {isStudent && (
              <label className="block">
                <span className="label text-xs">Причина смены класса (попадёт в историю)</span>
                <input name="reason" className="input py-1.5 text-[13px]" placeholder="Перевод в другой класс" />
              </label>
            )}

            <button className="btn btn-primary w-full py-2 text-[13px]">Сохранить профиль</button>
            <p className="text-[11px] text-brand-400">
              Создан {formatDate(user.createdAt)}. Откликов: {user._count.applications} · обменов наград: {user._count.redemptions}
            </p>
          </form>

          {isStudent && user.classChanges.length > 0 && (
            <div className="card p-3.5">
              <div className="text-[13px] font-semibold text-brand-900">История классов</div>
              <div className="mt-2 space-y-1 text-[12px] text-brand-600">
                {user.classChanges.map((change) => (
                  <div key={change.id} className="flex justify-between gap-2">
                    <span>
                      {change.fromClass ? formatClassName(change.fromClass) : "—"} → {formatClassName(change.toClass)}
                    </span>
                    <span className="text-brand-400">{formatDate(change.createdAt)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* роль, доступ, КП */}
        <div className="space-y-3">
          <form action={setRoleAction} className="card card-pad space-y-2">
            <input type="hidden" name="userId" value={user.id} />
            <div className="text-[13px] font-semibold text-brand-900">Роль</div>
            <label className="block">
              <span className="label text-xs">Уровень доступа</span>
              <select name="role" defaultValue={user.role} className="input py-1.5 text-[13px]">
                {ROLE_OPTIONS.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABEL[role]}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn btn-ghost w-full py-1.5 text-[12.5px]">Сменить роль</button>
          </form>

          <div className="card card-pad space-y-2">
            <div className="text-[13px] font-semibold text-brand-900">Доступ</div>
            <div className="flex flex-wrap gap-2">
              <form action={blockUserAction}>
                <input type="hidden" name="userId" value={user.id} />
                <input type="hidden" name="action" value={user.status === "BLOCKED" ? "unblock" : "block"} />
                <button className="btn btn-ghost px-3 py-1.5 text-[12px]">
                  {user.status === "BLOCKED" ? "Разблокировать" : "Заблокировать"}
                </button>
              </form>

              {isStudent && (
                <form action={markStudentLeftAction} className="flex flex-1 flex-wrap items-center gap-1.5">
                  <input type="hidden" name="userId" value={user.id} />
                  <input type="hidden" name="back" value={user.leftAt ? "1" : "0"} />
                  {!user.leftAt && (
                    <input name="reason" className="input h-8 min-w-0 flex-1 py-1 text-[12px]" placeholder="Причина выбытия" />
                  )}
                  <button className="btn btn-ghost px-3 py-1.5 text-[12px]">
                    {user.leftAt ? "Вернуть в школу" : "Выбыл из школы"}
                  </button>
                </form>
              )}
            </div>
            {user.leftAt && (
              <p className="text-[11px] text-brand-400">
                Выбыл {formatDate(user.leftAt)}: {user.leftReason || "без причины"}
              </p>
            )}
          </div>

          <div className="card card-pad space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-[13px] font-semibold text-brand-900">Курпоинты</div>
              <span className="text-[11px] text-brand-400">{user.level}</span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-brand-50 py-1.5">
                <div className="text-[10.5px] uppercase text-brand-400">Баланс</div>
                <div className="text-[13px] font-bold text-brand-900">{formatPoints(user.balance)}</div>
              </div>
              <div className="rounded-lg bg-brand-50 py-1.5">
                <div className="text-[10.5px] uppercase text-brand-400">Заработано</div>
                <div className="text-[13px] font-bold text-brand-900">{formatPoints(user.totalEarned)}</div>
              </div>
              <div className="rounded-lg bg-brand-50 py-1.5">
                <div className="text-[10.5px] uppercase text-brand-400">Потрачено</div>
                <div className="text-[13px] font-bold text-brand-900">{formatPoints(spent)}</div>
              </div>
            </div>

            <form action={adjustPointsAction} className="space-y-2">
              <input type="hidden" name="userId" value={user.id} />
              <label className="block">
                <span className="label text-xs">Начислить или списать</span>
                <input
                  name="amount"
                  type="number"
                  step="5"
                  required
                  className="input py-1.5 text-[13px]"
                  placeholder="50 или -30"
                />
              </label>
              <input name="comment" className="input py-1.5 text-[13px]" placeholder="Причина, например «за помощь на концерте»" />
              <div className="flex gap-2">
                <button className="btn btn-primary flex-1 py-2 text-[12.5px]">Применить</button>
              </div>
              <p className="text-[11px] text-brand-400">Положительная сумма начисляет, отрицательная — списывает. Всё попадает в историю операций.</p>
            </form>
          </div>
        </div>
      </div>

      <div className="card mt-3">
        <div className="border-b border-brand-50 px-3.5 py-2 text-[13px] font-semibold text-brand-900">Последние операции</div>
        <div className="divide-y divide-brand-50">
          {user.transactions.length === 0 && <div className="px-3.5 py-3 text-[12px] text-brand-400">Операций пока нет.</div>}
          {user.transactions.map((tx) => (
            <div key={tx.id} className="flex items-center gap-3 px-3.5 py-2 text-[12px]">
              <span className="min-w-0 flex-1 truncate text-brand-700">
                {TYPE_LABEL[tx.type] || tx.type}
                {tx.comment ? ` · ${tx.comment}` : ""}
              </span>
              <span className="text-[11px] text-brand-400">{formatDateTime(tx.createdAt)}</span>
              <span className={`w-16 text-right font-semibold ${tx.amount >= 0 ? "text-accent-700" : "text-rose-600"}`}>
                {tx.amount >= 0 ? "+" : ""}
                {formatPoints(tx.amount)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
