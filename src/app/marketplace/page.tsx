import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { Alert, EmptyState } from "@/components/ui";
import { Coin } from "@/components/Icon";
import { formatDate, formatDateTime, formatPoints } from "@/lib/points";
import { redeemAction } from "@/app/actions/awards";
import { AwardPhoto } from "@/components/AwardPhoto";
import { AwardEditModal } from "@/components/AwardEditModal";
import { AwardDetailsModal } from "@/components/AwardDetailsModal";
import { AwardCreateModal } from "@/components/AwardCreateModal";
import { ToastFromQuery } from "@/components/ToastFromQuery";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { AutoFilterForm } from "@/components/AutoFilterForm";

export const dynamic = "force-dynamic";

type Sort = "price-asc" | "price-desc" | "new";

export default async function MarketplacePage({
  searchParams,
}: {
  searchParams: { ok?: string; error?: string; q?: string; sort?: string; affordable?: string };
}) {
  const user = await requireUser();
  const isStudent = user.role === "STUDENT";

  const q = (searchParams.q || "").trim();
  const sort = (searchParams.sort as Sort) || "price-asc";
  const onlyAffordable = searchParams.affordable === "1";

  const [awardsRaw, redemptions] = await Promise.all([
    prisma.award.findMany({
      where: {
        // ученик видит только витрину, сотрудник — ещё и архив
        ...(isStudent ? { isActive: true, archivedAt: null } : {}),
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: "insensitive" } },
                { description: { contains: q, mode: "insensitive" } },
                { partner: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: sort === "price-desc" ? { price: "desc" } : sort === "new" ? { createdAt: "desc" } : { price: "asc" },
    }),
    prisma.redemption.findMany({
      where: isStudent ? { userId: user.id } : {},
      include: { award: true, user: true },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
  ]);

  const pendingRedemptions = isStudent ? redemptions.filter((r) => r.status === "ISSUED") : [];
  const awardsSorted = isStudent ? awardsRaw : [...awardsRaw].sort((a, b) => Number(Boolean(a.archivedAt)) - Number(Boolean(b.archivedAt)));
  const awards = onlyAffordable && isStudent ? awardsSorted.filter((a) => a.price <= user.balance && a.stock > 0) : awardsSorted;

  const errors: Record<string, string> = {
    "not-enough": "Недостаточно курпоинтов для этой награды.",
    "out-of-stock": "Награда закончилась — выберите другую.",
    "award-unavailable": "Награда недоступна.",
    "students-only": "Обменивать курпоинты могут только ученики.",
  };

  return (
    <AppShell user={user} active="/marketplace">
      <ToastFromQuery
        messages={{
          award: { text: "Награда сохранена", description: "Карточка обновлена на витрине." },
          archived: {
            text: "Награда снята с продажи",
            description: "Она ушла в архив. У кого награда уже есть — останется в «Моих наградах».",
            kind: "warn",
          },
          restored: { text: "Награда возвращена на витрину" },
          "not-found": { text: "Награда не найдена", kind: "error" },
        }}
      />
      <PageHeader
        title="Маркетплейс наград"
        subtitle="Только школьные и партнёрские блага — курпоинты нельзя обменять на деньги."
        action={isStudent ? null : <AwardCreateModal />}
      />


      {isStudent && pendingRedemptions.length > 0 && (
        <div className="card mb-3 border-amber-200 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[13px] font-semibold text-brand-900">
              Ваши награды: заберите у куратора{" "}
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">{pendingRedemptions.length}</span>
            </div>
            <Link href="/my-awards" className="text-[12px] font-semibold text-brand-600 hover:underline">
              все мои награды →
            </Link>
          </div>
          <div className="mt-2 space-y-1.5">
            {pendingRedemptions.slice(0, 3).map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-2 text-[12.5px]">
                <span className="min-w-0 flex-1 truncate font-medium text-brand-800">{r.award.title}</span>
                <span className="text-[11px] text-brand-400">обмен {formatDateTime(r.createdAt)}</span>
                <code className="rounded-md bg-brand-900 px-2 py-1 font-mono text-[12px] font-bold tracking-widest text-white">{r.code}</code>
              </div>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-brand-400">Покажите код куратору — в разделе «Выдача наград» он отметит выдачу.</p>
        </div>
      )}

      {/* единая панель фильтров: поиск, сортировка, «по карману» */}
      <AutoFilterForm action="/marketplace" className="mb-3 space-y-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2 sm:space-y-0">
        <input
          name="q"
          defaultValue={q}
          className="input w-full py-2 text-[13px] sm:w-auto sm:max-w-xs sm:flex-1 sm:py-1.5"
          placeholder="Поиск по названию или партнёру"
        />
        <div className="flex flex-wrap items-center gap-2">
          <select name="sort" aria-label="Сортировка наград" defaultValue={sort} className="input flex-1 py-2 text-[13px] sm:w-auto sm:flex-none sm:py-1.5">
            <option value="price-asc">Сначала дешевле</option>
            <option value="price-desc">Сначала дороже</option>
            <option value="new">Новые</option>
          </select>
          {isStudent && (
            <label className="flex min-h-[32px] items-center gap-1.5 text-[13px] text-brand-600">
              <input type="checkbox" name="affordable" value="1" defaultChecked={onlyAffordable} className="h-3.5 w-3.5 rounded border-brand-300" />
              по карману
            </label>
          )}
          {(q || onlyAffordable || sort !== "price-asc") && (
            <a href="/marketplace" className="tap text-[13px] font-semibold text-brand-600 hover:underline">
              сбросить
            </a>
          )}
          <span className="ml-auto text-xs text-brand-400 sm:ml-0">наград: {awards.length}</span>
        </div>
      </AutoFilterForm>

      {awards.length === 0 ? (
        <EmptyState title="Ничего не нашли" text="Измените запрос или снимите фильтр «по карману»." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {awards.map((a) => {
          const affordable = isStudent && user.balance >= a.price;
          return (
            <div key={a.id} className="card group flex min-w-0 flex-col overflow-hidden">
              <div className="relative">
                <AwardPhoto src={a.imageUrl} alt={a.title} fallback={a.emoji} className="h-44 w-full sm:h-40" />
                {!isStudent && (
                  <AwardEditModal
                    award={{
                      id: a.id,
                      title: a.title,
                      description: a.description,
                      partner: a.partner,
                      emoji: a.emoji,
                      imageUrl: a.imageUrl,
                      price: a.price,
                      previousPrice: a.previousPrice,
                      stock: a.stock,
                      archivedAt: a.archivedAt ? a.archivedAt.toISOString() : null,
                    }}
                  />
                )}
                {a.archivedAt ? (
                  <span className="absolute left-2 top-2 rounded-lg bg-brand-900/90 px-2 py-1 text-[11px] font-semibold text-white">снят с продажи</span>
                ) : a.stock <= 0 ? (
                  <span className="absolute left-2 top-2 rounded-lg bg-rose-600/90 px-2 py-1 text-[11px] font-semibold text-white">закончилась</span>
                ) : null}
              </div>

              <div className="flex flex-1 flex-col p-3">
                <AwardDetailsModal
                  award={{
                    title: a.title,
                    description: a.description,
                    price: a.price,
                    previousPrice: a.previousPrice,
                    partner: a.partner,
                    imageUrl: a.imageUrl,
                    emoji: a.emoji,
                    stock: a.stock,
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="line-clamp-2 text-[13px] font-semibold leading-snug text-brand-900">{a.title}</div>
                      <div className="mt-0.5 truncate text-xs text-brand-400">{a.partner || "Школа № 1298"}</div>
                    </div>
                    <div className="shrink-0 whitespace-nowrap text-right">
                      <div className="flex items-baseline justify-end gap-1">
                        <span className="text-[15px] font-bold leading-none text-brand-900">{formatPoints(a.price)}</span>
                        <span className="text-[11px] font-semibold text-brand-500">КП</span>
                      </div>
                      {a.previousPrice && a.previousPrice !== a.price && (
                        <div className="text-[11px] text-brand-400 line-through">{formatPoints(a.previousPrice)} КП</div>
                      )}
                    </div>
                  </div>

                  {a.description && <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-brand-500">{a.description}</p>}
                </AwardDetailsModal>

                <div className="mt-auto pt-2.5">
                  {a.archivedAt ? (
                    <div className="text-[11px] text-brand-400">в архиве · {isStudent ? "обмен недоступен" : "у учеников не показывается"}</div>
                  ) : !isStudent ? (
                    <div className="text-[11px] text-brand-400">осталось {a.stock} · обмен для учеников</div>
                  ) : a.stock <= 0 ? (
                    <div className="text-[11px] text-rose-500">награда закончилась</div>
                  ) : affordable ? (
                    <form action={redeemAction}>
                      <input type="hidden" name="awardId" value={a.id} />
                      <ConfirmSubmit
                        className="btn btn-accent min-h-[34px] w-full py-1.5 text-[13px]"
                        title="Обменять курпоинты?"
                        text={`Будет списано ${formatPoints(a.price)} КП за награду «${a.title}». После обмена вы получите код и сможете забрать награду у куратора.`}
                        note="Обмен нельзя отменить самостоятельно — проверьте, что награда действительно нужна."
                        confirmLabel="Да, обменять"
                      >
                        Обменять
                      </ConfirmSubmit>
                    </form>
                  ) : (
                    <div className="rounded-lg bg-brand-50 px-2 py-1.5 text-center text-[11px] text-brand-500">
                      не хватает {formatPoints(a.price - user.balance)} КП
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        </div>
      )}
    </AppShell>
  );
}
