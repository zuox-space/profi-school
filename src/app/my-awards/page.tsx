import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/ui";
import { CopyCode } from "@/components/CopyCode";
import { formatDateTime, formatPoints } from "@/lib/points";

export const dynamic = "force-dynamic";

function AwardThumb({ imageUrl, emoji, title }: { imageUrl: string | null; emoji: string; title: string }) {
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-brand-50 text-xl">
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt={title} className="h-full w-full object-cover" />
      ) : (
        emoji
      )}
    </div>
  );
}

/** Мои награды: сначала то, что ждёт выдачи, ниже — история. */
export default async function MyAwardsPage() {
  const user = await requireUser();

  const redemptions = await prisma.redemption.findMany({
    where: { userId: user.id },
    include: { award: true },
    orderBy: { createdAt: "desc" },
  });

  const pending = redemptions.filter((r) => r.status === "ISSUED");
  const history = redemptions.filter((r) => r.status !== "ISSUED");

  return (
    <AppShell user={user} active="/my-awards">
      <PageHeader
        title="Мои награды"
        subtitle="Покажите код куратору — он отметит выдачу. После этого код перестаёт действовать."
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
        <div className="space-y-4">
          <section>
            <div className="mb-2 flex items-center gap-2">
              <h2 className="text-[13px] font-semibold text-brand-900">Ждут выдачи</h2>
              {pending.length > 0 && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">{pending.length}</span>
              )}
            </div>

            {pending.length === 0 ? (
              <div className="card px-4 py-3 text-[12.5px] text-brand-400">
                Все награды выданы. Новые появятся здесь после обмена в маркетплейсе.
              </div>
            ) : (
              <div className="space-y-2">
                {pending.map((r) => (
                  <div key={r.id} className="card border-amber-200 p-3">
                    <div className="flex items-start gap-3">
                      <AwardThumb imageUrl={r.award.imageUrl} emoji={r.award.emoji} title={r.award.title} />
                      <div className="min-w-0 flex-1">
                        <div className="line-clamp-2 text-[13.5px] font-semibold text-brand-900">{r.award.title}</div>
                        <div className="text-[11.5px] text-brand-400">
                          {formatPoints(r.price)} КП · обмен {formatDateTime(r.createdAt)}
                        </div>
                      </div>
                      <span className="badge badge-green shrink-0">можно получить</span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <CopyCode code={r.code} />
                      <span className="text-[11.5px] text-brand-400">Покажите код куратору — он отметит выдачу.</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {history.length > 0 && (
            <section>
              <h2 className="mb-2 text-[13px] font-semibold text-brand-900">История</h2>
              <div className="card divide-y divide-brand-50">
                {history.map((r) => (
                  <div key={r.id} className="flex items-center gap-3 px-3.5 py-2.5">
                    <AwardThumb imageUrl={r.award.imageUrl} emoji={r.award.emoji} title={r.award.title} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12.5px] font-medium text-brand-900">{r.award.title}</div>
                      <div className="text-[11px] text-brand-400">
                        {formatPoints(r.price)} КП · {formatDateTime(r.createdAt)}
                      </div>
                    </div>
                    <code className="rounded-md bg-brand-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-brand-500">{r.code}</code>
                    <span className={`badge shrink-0 ${r.status === "USED" ? "badge-blue" : "badge-red"}`}>
                      {r.status === "USED" ? "выдано" : "отменено"}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </AppShell>
  );
}
