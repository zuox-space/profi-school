import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { createCategoryAction, saveRateAction } from "@/app/actions/admin";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const admin = await requireAdmin();
  const [categories, pendingCount] = await Promise.all([
    prisma.category.findMany({
      orderBy: { title: "asc" },
      include: { _count: { select: { tasks: true } } },
    }),
    prisma.user.count({ where: { status: "PENDING" } }),
  ]);

  const activeCount = categories.filter((c) => c.isActive).length;

  return (
    <AppShell user={admin} active="/admin/categories" pendingAdmin={pendingCount}>
      <PageHeader
        title="Категории заданий"
        subtitle="Категория — это ярлык для группировки и фильтра. Сколько курпоинтов начислить, вы указываете в самом задании."
      />

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-50 px-3.5 py-2.5">
          <div className="text-sm font-semibold text-brand-900">Все категории</div>
          <div className="flex items-center gap-1.5 text-[11px]">
            <span className="badge badge-gray">всего {categories.length}</span>
            <span className="badge badge-green">активных {activeCount}</span>
          </div>
        </div>

        {/* шапка таблицы */}
        <div className="hidden items-center gap-2 border-b border-brand-50 bg-brand-50/60 px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-brand-500 sm:grid sm:grid-cols-[minmax(0,1fr)_150px_80px_170px]">
          <span>Категория</span>
          <span>Код</span>
          <span>Заданий</span>
          <span className="text-right">Статус и действие</span>
        </div>

        <div className="divide-y divide-brand-50">
          {categories.length === 0 && (
            <div className="px-3.5 py-6 text-center text-[13px] text-brand-400">Категорий пока нет — добавьте первую ниже.</div>
          )}

          {categories.map((c) => (
            <form
              key={c.id}
              action={saveRateAction}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-3.5 py-2 transition hover:bg-brand-50/40 sm:grid-cols-[minmax(0,1fr)_150px_80px_170px]"
            >
              <input type="hidden" name="categoryId" value={c.id} />

              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-50 text-[13px] leading-none">{c.icon}</span>
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium leading-tight text-brand-900">{c.title}</div>
                  <div className="truncate text-[10.5px] leading-tight text-brand-400 sm:hidden">
                    {c.code} · заданий {c._count.tasks}
                  </div>
                </div>
              </div>

              <div className="hidden truncate font-mono text-[11.5px] text-brand-500 sm:block">{c.code}</div>
              <div className="hidden text-[12px] text-brand-600 sm:block">{c._count.tasks}</div>

              <div className="flex items-center justify-end gap-2.5 sm:gap-3">
                <label className="flex items-center gap-1.5 whitespace-nowrap text-[11.5px] text-brand-500" title="Категория активна">
                  <input type="checkbox" name="isActive" defaultChecked={c.isActive} className="h-3.5 w-3.5 rounded border-brand-300" aria-label="Активна" />
                  <span className="hidden sm:inline">активна</span>
                </label>
                <button className="btn btn-ghost min-h-[28px] shrink-0 px-2.5 py-1 text-[11.5px]">сохранить</button>
              </div>
            </form>
          ))}
        </div>
      </div>

      <form action={createCategoryAction} className="card mt-3 px-3.5 py-3">
        <div className="text-[13px] font-semibold text-brand-900">Новая категория</div>
        <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_170px_90px_auto]">
          <input name="title" required className="input py-1.5 text-[13px]" placeholder="Название, например «Помощь на концерте»" />
          <input name="code" required className="input py-1.5 text-[13px]" placeholder="код: concert" />
          <input name="icon" className="input py-1.5 text-[13px]" defaultValue="✨" maxLength={4} placeholder="иконка" aria-label="Иконка" />
          <button className="btn btn-primary py-1.5 text-[13px]">Добавить</button>
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-brand-400">
          Курпоинты указываются при создании задания — у каждой категории своей ставки больше нет.
        </p>
      </form>
    </AppShell>
  );
}
