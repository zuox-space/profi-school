import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { AdminAlerts } from "@/components/AdminNav";
import { saveLevelAction } from "@/app/actions/admin";

export const dynamic = "force-dynamic";

export default async function AdminLevelsPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const admin = await requireAdmin();
  const [levels, pendingCount] = await Promise.all([
    prisma.level.findMany({ orderBy: { minTotalEarned: "asc" } }),
    prisma.user.count({ where: { status: "PENDING" } }),
  ]);

  return (
    <AppShell user={admin} active="/admin/levels" pendingAdmin={pendingCount}>
      <PageHeader
        title="Уровни участия"
        subtitle="Уровень считается по сумме заработанных курпоинтов. Порог можно изменить или добавить новый уровень."
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="space-y-2.5">
          {levels.map((l) => (
            <form key={l.id} action={saveLevelAction} className="card grid grid-cols-2 items-end gap-3 p-4 sm:flex sm:flex-wrap">
              <input type="hidden" name="levelId" value={l.id} />
              <div className="w-full sm:w-14">
                <label className="label text-xs">Иконка</label>
                <input name="icon" defaultValue={l.icon} maxLength={4} className="input py-1.5 text-center text-[13px]" />
              </div>
              <div className="col-span-2 min-w-0 sm:flex-1">
                <label className="label text-xs">Название</label>
                <input name="name" defaultValue={l.name} className="input py-1.5 text-[13px]" />
              </div>
              <div className="w-full sm:w-28">
                <label className="label text-xs">От КП</label>
                <input name="minTotalEarned" type="number" min="0" defaultValue={l.minTotalEarned} className="input py-1.5 text-[13px]" />
              </div>
              <button className="btn btn-ghost col-span-2 mb-0.5 min-h-[34px] w-full px-3 py-1.5 text-xs sm:col-span-1 sm:w-auto">сохранить</button>
            </form>
          ))}
        </div>

        <form action={saveLevelAction} className="card card-pad space-y-2.5 self-start">
          <div className="text-sm font-semibold text-brand-900">Новый уровень</div>
          <div className="grid grid-cols-[64px_1fr] gap-2">
            <input name="icon" defaultValue="⭐" maxLength={4} className="input py-1.5 text-center text-[13px]" placeholder="⭐" />
            <input name="name" required className="input py-1.5 text-[13px]" placeholder="Название уровня" />
          </div>
          <input name="minTotalEarned" type="number" min="0" required className="input py-1.5 text-[13px]" placeholder="Порог в КП, например 1000" />
          <button className="btn btn-primary w-full">Добавить уровень</button>
        </form>
      </div>
    </AppShell>
  );
}