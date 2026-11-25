import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { formatDateTime, formatPoints } from "@/lib/points";
import { EmptyState } from "@/components/ui";

export const dynamic = "force-dynamic";

/** Мои награды: коды для получения у куратора. */
export default async function MyAwardsPage() {
  const user = await requireUser();

  const redemptions = await prisma.redemption.findMany({
    where: { userId: user.id },
    include: { award: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <AppShell user={user} active="/my-awards">
      <PageHeader
        title="Мои награды"
        subtitle="Покажите код куратору — он отметит выдачу. Код действует, пока награда не выдана."
        action={
          <Link href="/marketplace" className="btn btn-ghost">
            В маркетплейс
          </Link>
        }
      />

      {redemptions.length === 0 ? (
        <EmptyState
          title="Пока нет наград"
          text="Обменяйте заработанные курпоинты в маркетплейсе — здесь появится код получения."
          action={
            <Link href="/marketplace" className="btn btn-primary">
              Выбрать награду
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {redemptions.map((r) => (
            <div key={r.id} className="card p-3">
              <div className="flex items-start gap-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brand-50 text-2xl">
                  {r.award.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.award.imageUrl} alt={r.award.title} className="h-full w-full object-cover" />
                  ) : (
                    r.award.emoji
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="line-clamp-2 text-[13px] font-semibold text-brand-900">{r.award.title}</div>
                  <div className="text-xs text-brand-400">{formatPoints(r.award.price)} КП · {formatDateTime(r.createdAt)}</div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <code className="rounded-lg bg-brand-900 px-2.5 py-1 font-mono text-sm font-bold tracking-widest text-white">{r.code}</code>
                    <span className={`badge ${r.status === "USED" ? "badge-blue" : r.status === "CANCELLED" ? "badge-red" : "badge-green"}`}>
                      {r.status === "USED" ? "выдано" : r.status === "CANCELLED" ? "отменено" : "можно получить"}
                    </span>
                  </div>
                  {r.award.archivedAt && <div className="mt-1 text-[11px] text-brand-400">награда снята с продажи</div>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
