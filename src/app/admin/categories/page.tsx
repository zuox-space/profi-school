import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { AdminAlerts } from "@/components/AdminNav";
import { createCategoryAction, saveRateAction } from "@/app/actions/admin";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const admin = await requireAdmin();
  const [categories, pendingCount] = await Promise.all([
    prisma.category.findMany({ orderBy: { title: "asc" } }),
    prisma.user.count({ where: { status: "PENDING" } }),
  ]);

  return (
    <AppShell user={admin} active="/admin/categories" pendingAdmin={pendingCount}>
      <PageHeader
        title="Категории заданий"
        subtitle="Категория — это ярлык для группировки и фильтра. Сколько курпоинтов начислить, вы указываете в самом задании."
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="space-y-2.5">
          {categories.map((c) => (
            <form key={c.id} action={saveRateAction} className="card flex flex-wrap items-center gap-3 p-3.5">
              <input type="hidden" name="categoryId" value={c.id} />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-brand-900">{c.icon} {c.title}</div>
                <div className="text-xs text-brand-400">код {c.code}</div>
              </div>
              <label className="flex min-h-[32px] items-center gap-1.5 pb-1 text-xs text-brand-500">
                <input type="checkbox" name="isActive" defaultChecked={c.isActive} className="h-3.5 w-3.5 rounded border-brand-300" />
                активна
              </label>
              <button className="btn btn-ghost mb-0.5 min-h-[32px] px-3 py-1.5 text-xs">сохранить</button>
            </form>
          ))}
        </div>

        <form action={createCategoryAction} className="card card-pad space-y-2.5 self-start">
          <div className="text-sm font-semibold text-brand-900">Новая категория</div>
          <input name="title" required className="input" placeholder="Название, например «Помощь на концерте»" />
          <div className="grid grid-cols-2 gap-2">
            <input name="code" required className="input py-1.5 text-[13px]" placeholder="код: concert" />
            <input name="icon" className="input py-1.5 text-[13px]" defaultValue="✨" maxLength={4} placeholder="иконка" />
          </div>
          <p className="text-xs text-brand-400">Курпоинты указываются при создании задания — у каждой категории своей ставки больше нет.</p>
          <button className="btn btn-primary w-full">Добавить категорию</button>
        </form>
      </div>
    </AppShell>
  );
}