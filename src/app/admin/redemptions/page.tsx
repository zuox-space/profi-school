import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireAnyRole } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/ui";
import { formatDateTime, formatPoints } from "@/lib/points";
import { formatClassName } from "@/lib/classes";
import { issueRedemptionAction, issueRedemptionByIdAction, lookupRedemptionAction } from "@/app/actions/admin";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "pending", label: "Ждут выдачи" },
  { key: "issued", label: "Выдано" },
] as const;

/** Выдача наград: очередь «купил, но не забрал», поиск по коду, история выдач. */
export default async function AdminRedemptionsPage({
  searchParams,
}: {
  searchParams: { code?: string; ok?: string; error?: string; tab?: string; q?: string };
}) {
  const admin = await requireAnyRole(["CURATOR", "ADMIN"]);
  const code = (searchParams.code || "").trim().toUpperCase();
  const query = (searchParams.q || "").trim();
  const tab = searchParams.tab === "issued" ? "issued" : "pending";

  const [pendingCount, usedCount, redemption, pending, issued] = await Promise.all([
    prisma.redemption.count({ where: { status: "ISSUED" } }),
    prisma.redemption.count({ where: { status: "USED" } }),
    code
      ? prisma.redemption.findUnique({ where: { code }, include: { award: true, user: true, issuedBy: true } })
      : Promise.resolve(null),
    prisma.redemption.findMany({
      where: {
        status: "ISSUED",
        ...(query
          ? {
              OR: [
                { code: { contains: query.toUpperCase() } },
                { user: { fullName: { contains: query, mode: "insensitive" } } },
                { user: { className: { contains: query, mode: "insensitive" } } },
                { award: { title: { contains: query, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      include: { award: true, user: true },
      orderBy: { createdAt: "asc" },
      take: 200,
    }),
    prisma.redemption.findMany({
      where: {
        status: "USED",
        ...(query
          ? {
              OR: [
                { code: { contains: query.toUpperCase() } },
                { user: { fullName: { contains: query, mode: "insensitive" } } },
                { award: { title: { contains: query, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      include: { award: true, user: true, issuedBy: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  return (
    <AppShell user={admin} active="/admin/redemptions">
      <PageHeader
        title="Выдача наград"
        subtitle="Ниже — награды, которые уже куплены, но ещё не забраны. Найдите ученика по имени, классу или коду и подтвердите выдачу."
      />

      {/* быстрый поиск по коду */}
      <form action={lookupRedemptionAction} className="mb-3 flex flex-wrap items-end gap-2">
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
            placeholder="КП-XXXXX"
            autoComplete="off"
          />
        </div>
        <button className="btn btn-primary px-4 py-2">Найти</button>
      </form>

      {/* отдельная форма: вложенные <form> недопустимы и ломали выдачу */}
      {redemption && redemption.status === "ISSUED" && (
        <form action={issueRedemptionAction} className="mb-3">
          <input type="hidden" name="code" value={redemption.code} />
          <button className="btn btn-accent px-4 py-2">Подтвердить выдачу</button>
        </form>
      )}

      {redemption && (
        <div className="card mb-3 p-4">
          <div className="flex flex-wrap items-start gap-4">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-xl bg-brand-50 text-3xl">
              {redemption.award.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={redemption.award.imageUrl} alt={redemption.award.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />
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
                  {redemption.user.className ? ` · ${formatClassName(redemption.user.className)}` : ""}
                </div>
                <div>
                  Код: <span className="font-mono font-semibold">{redemption.code}</span> · обмен {formatDateTime(redemption.createdAt)}
                </div>
                <div>
                  Статус:{" "}
                  <span
                    className={`badge ${
                      redemption.status === "USED" ? "badge-blue" : redemption.status === "CANCELLED" ? "badge-red" : "badge-green"
                    }`}
                  >
                    {redemption.status === "USED" ? "выдано" : redemption.status === "CANCELLED" ? "отменено" : "можно получить"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* вкладки и поиск */}
      <div className="mb-2 flex flex-wrap items-center gap-1">
        {TABS.map((t) => {
          const active = tab === t.key;
          const count = t.key === "pending" ? pendingCount : usedCount;
          return (
            <Link
              key={t.key}
              href={`/admin/redemptions?tab=${t.key}`}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition ${
                active ? "bg-brand-700 text-white" : "text-brand-600 hover:bg-brand-50"
              }`}
            >
              {t.label}
              <span className={`rounded-full px-1.5 text-[11px] font-bold ${active ? "bg-white/20" : "bg-brand-100 text-brand-700"}`}>
                {count}
              </span>
            </Link>
          );
        })}
      </div>

      <form action="/admin/redemptions" className="mb-3 flex flex-wrap items-center gap-2">
        <input type="hidden" name="tab" value={tab} />
        <input
          name="q"
          defaultValue={query}
          className="input w-full py-2 text-[13px] sm:w-72"
          placeholder="Имя, класс, код или награда"
        />
        <button className="btn btn-primary px-4 py-2 text-[13px]">Найти</button>
        {query && (
          <Link href={`/admin/redemptions?tab=${tab}`} className="text-[13px] font-semibold text-brand-600 hover:underline">
            сбросить
          </Link>
        )}
      </form>

      {tab === "pending" ? (
        pending.length === 0 ? (
          <EmptyState
            title={query ? "Ничего не нашли" : "Очередь пуста"}
            text={query ? "Попробуйте другое имя, класс или код." : "Как только ученик обменяет курпоинты, награда появится здесь до выдачи."}
          />
        ) : (
          <div className="space-y-2">
            {pending.map((r) => (
              <div key={r.id} className="card flex flex-wrap items-center gap-3 p-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-brand-50 text-xl">
                  {r.award.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.award.imageUrl} alt={r.award.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  ) : (
                    r.award.emoji
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-semibold text-brand-900">{r.award.title}</div>
                  <div className="truncate text-[12px] text-brand-600">
                    {r.user.fullName}
                    {r.user.className ? ` · ${formatClassName(r.user.className)}` : ""}
                  </div>
                  <div className="text-[11px] text-brand-400">обмен {formatDateTime(r.createdAt)}</div>
                </div>

                <code className="rounded-md bg-brand-50 px-2 py-1 font-mono text-[12px] font-semibold text-brand-700">{r.code}</code>
                <span className="text-[12px] font-semibold text-brand-700">{formatPoints(r.price)} КП</span>

                <form action={issueRedemptionByIdAction}>
                  <input type="hidden" name="redemptionId" value={r.id} />
                  <button className="btn btn-accent px-3 py-1.5 text-[12px]">Выдать</button>
                </form>
              </div>
            ))}
          </div>
        )
      ) : issued.length === 0 ? (
        <EmptyState title="Выдач пока нет" text="Подтверждённые выдачи появятся здесь с датой и сотрудником." />
      ) : (
        <div className="card divide-y divide-brand-50">
          {issued.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg bg-brand-50 text-base">
                {r.award.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.award.imageUrl} alt={r.award.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                ) : (
                  r.award.emoji
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-medium text-brand-900">{r.award.title}</div>
                <div className="truncate text-xs text-brand-400">
                  {r.user.fullName}
                  {r.user.className ? ` · ${formatClassName(r.user.className)}` : ""} · выдал {r.issuedBy?.fullName || "—"}
                </div>
              </div>
              <code className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">{r.code}</code>
              <span className="text-[11px] text-brand-400">обмен {formatDateTime(r.createdAt)}</span>
              <span className="badge badge-blue">выдано</span>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
