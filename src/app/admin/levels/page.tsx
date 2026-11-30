import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { AdminAlerts } from "@/components/AdminNav";
import { saveLevelAction, saveLevelCharacterAction, deleteLevelCharacterAction } from "@/app/actions/admin";
import { ImageCropper } from "@/components/ImageCropper";

export const dynamic = "force-dynamic";

export default async function AdminLevelsPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const admin = await requireAdmin();
  const [levels, characters, pendingCount] = await Promise.all([
    prisma.level.findMany({ orderBy: { minTotalEarned: "asc" } }),
    prisma.levelCharacter.findMany({
      include: { level: true },
      orderBy: [{ level: { minTotalEarned: "asc" } }, { classFrom: "asc" }, { createdAt: "asc" }],
    }),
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

      <section className="mt-5 space-y-3">
        <div className="card card-pad">
          <div className="text-sm font-semibold text-brand-900">Персонажи по классам</div>
          <p className="mt-0.5 text-xs text-brand-500">
            Фото персонажа привязано к уровню и диапазону классов: например «Помощник» для 4–6 и «Организатор» для 7–11.
            Если для класса и уровня ничего не настроено, показывается встроенная картинка.
          </p>

          <form action={saveLevelCharacterAction} className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_90px_90px_auto] sm:items-end">
            <div>
              <label className="label text-xs" htmlFor="levelId">
                Уровень
              </label>
              <select id="levelId" name="levelId" className="input py-1.5 text-[13px]" required>
                {levels.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.icon} {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label text-xs" htmlFor="classFrom">
                Классы с
              </label>
              <input id="classFrom" name="classFrom" type="number" min="1" max="11" defaultValue="1" className="input py-1.5 text-[13px]" required />
            </div>
            <div>
              <label className="label text-xs" htmlFor="classTo">
                по
              </label>
              <input id="classTo" name="classTo" type="number" min="1" max="11" defaultValue="3" className="input py-1.5 text-[13px]" required />
            </div>
            <button className="btn btn-primary h-[38px] w-full px-4 text-[13px] sm:w-auto">Сохранить</button>
            <div className="sm:col-span-4">
              <div className="text-xs font-medium text-brand-600">Фото персонажа</div>
              <ImageCropper name="image" />
            </div>
          </form>
        </div>

        {characters.length === 0 ? (
          <div className="card px-4 py-4 text-[13px] text-brand-400">
            Пока нет своих фото — используются встроенные картинки (тигр 1–3, черепаха 4–6, крокодил 7–11).
          </div>
        ) : (
          <div className="space-y-3">
            {levels.map((level) => {
              const rows = characters.filter((c) => c.levelId === level.id);
              if (rows.length === 0) return null;
              return (
                <div key={level.id} className="card p-3">
                  <div className="text-[12px] font-semibold text-brand-900">
                    {level.icon} {level.name}
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {rows.map((c) => (
                      <div key={c.id} className="flex items-center gap-2 rounded-lg border border-brand-100 p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={c.imageUrl} alt="" loading="lazy" decoding="async" className="h-12 w-12 shrink-0 object-contain" />
                        <div className="min-w-0 flex-1 text-[12px]">
                          <div className="font-medium text-brand-900">
                            классы {c.classFrom}–{c.classTo}
                          </div>
                          <div className="truncate text-[10px] text-brand-400">{c.imageUrl.split("/").pop()}</div>
                        </div>
                        <form action={deleteLevelCharacterAction}>
                          <input type="hidden" name="characterId" value={c.id} />
                          <button className="tap text-[11px] text-rose-600 hover:underline">удалить</button>
                        </form>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </AppShell>
  );
}