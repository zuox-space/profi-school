import { prisma } from "@/lib/db";
import { requireAnyRole } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { Alert } from "@/components/ui";
import { AdminAlerts } from "@/components/AdminNav";
import { formatDateTime } from "@/lib/points";
import { issueRedemptionAction, lookupRedemptionAction } from "@/app/actions/admin";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  "code-required": "Введите код из карточки награды.",
  "not-found": "Код не найден. Проверьте символы.",
  "already-used": "По этому коду награда уже выдана.",
  cancelled: "Обмен отменён, награда не подлежит выдаче.",
};

export default async function AdminRedemptionsPage({
  searchParams,
}: {
  searchParams: { code?: string; ok?: string; error?: string };
}) {
  const admin = await requireAnyRole(["CURATOR", "ADMIN"]);
  const code = (searchParams.code || "").trim().toUpperCase();

  const [pendingCount, redemption, recent] = await Promise.all([
    prisma.user.count({ where: { status: "PENDING" } }),
    code
      ? prisma.redemption.findUnique({ where: { code }, include: { award: true, user: true } })
      : Promise.resolve(null),
    prisma.redemption.findMany({
      where: { status: "USED" },
      include: { award: true, user: true },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  return (
    <AppShell user={admin} active="/admin/redemptions" pendingAdmin={pendingCount}>
      <PageHeader
        title="Выдача наград"
        subtitle="Ученик приходит с кодом. Введите код, проверьте товар и ученика и подтвердите выдачу — обмен закроется."
      />

      <form action={lookupRedemptionAction} className="mb-4 flex flex-wrap items-end gap-2">
        <div>
          <label className="label text-xs" htmlFor="code">
            Код получения
          </label>
          <input
            id="code"
            name="code"
            defaultValue={code}
            required
            className="input w-56 font-mono text-base uppercase tracking-widest"
            placeholder="KP-XXXXXX"
            autoComplete="off"
          />
        </div>
        <button className="btn btn-primary px-4 py-2">Найти</button>
        {redemption && redemption.status === "ISSUED" && (
          <form action={issueRedemptionAction}>
            <input type="hidden" name="code" value={redemption.code} />
            <button className="btn btn-accent px-4 py-2">Подтвердить выдачу</button>
          </form>
        )}
      </form>


      {redemption && (
        <div className="card p-4">
          <div className="flex flex-wrap items-start gap-4">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-xl bg-brand-50 text-3xl">
              {redemption.award.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={redemption.award.imageUrl} alt={redemption.award.title} className="h-full w-full object-cover" />
              ) : (
                redemption.award.emoji
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-base font-semibold text-brand-900">{redemption.award.title}</div>
              <div className="text-xs text-brand-500">{redemption.award.description || "Награда школы"}</div>
              <div className="mt-2 grid gap-1 text-[13px] text-brand-700">
                <div>
                  Забирает: <span className="font-semibold">{redemption.user.fullName}</span>
                  {redemption.user.className ? ` · ${redemption.user.className}` : ""}
                </div>
                <div>
                  Код: <span className="font-mono font-semibold">{redemption.code}</span> · {formatDateTime(redemption.createdAt)}
                </div>
                <div>
                  Статус:{" "}
                  <span className={`badge ${redemption.status === "USED" ? "badge-blue" : redemption.status === "CANCELLED" ? "badge-red" : "badge-green"}`}>
                    {redemption.status === "USED" ? "выдано" : redemption.status === "CANCELLED" ? "отменено" : "можно получить"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="card mt-4">
        <div className="border-b border-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-900">Последние выдачи</div>
        <div className="divide-y divide-brand-50">
          {recent.length === 0 && <div className="px-4 py-5 text-[13px] text-brand-400">Выдач пока не было.</div>}
          {recent.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg bg-brand-50 text-base">
                {r.award.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.award.imageUrl} alt={r.award.title} className="h-full w-full object-cover" />
                ) : (
                  r.award.emoji
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-medium text-brand-900">{r.award.title}</div>
                <div className="text-xs text-brand-400">
                  {r.user.fullName} · {r.user.className || "—"}
                </div>
              </div>
              <code className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">{r.code}</code>
              <span className="badge badge-blue">выдано</span>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
