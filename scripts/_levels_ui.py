import io
p = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src\app\admin\levels\page.tsx"
s = io.open(p, encoding="utf-8").read()

s = s.replace('import { saveLevelAction } from "@/app/actions/admin";',
              'import { saveLevelAction, saveLevelCharacterAction, deleteLevelCharacterAction } from "@/app/actions/admin";\nimport { ImageCropper } from "@/components/ImageCropper";')

s = s.replace('''  const [levels, pendingCount] = await Promise.all([
    prisma.level.findMany({ orderBy: { minTotalEarned: "asc" } }),
    prisma.user.count({ where: { status: "PENDING" } }),
  ]);''',
'''  const [levels, characters, pendingCount] = await Promise.all([
    prisma.level.findMany({ orderBy: { minTotalEarned: "asc" } }),
    prisma.levelCharacter.findMany({
      include: { level: true },
      orderBy: [{ classFrom: "asc" }, { createdAt: "asc" }],
    }),
    prisma.user.count({ where: { status: "PENDING" } }),
  ]);''')

section = '''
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
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {characters.map((c) => (
              <div key={c.id} className="card flex items-center gap-3 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-lg border border-brand-100 object-contain" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-medium text-brand-900">
                    {c.level.icon} {c.level.name}
                  </div>
                  <div className="text-[11px] text-brand-400">
                    классы {c.classFrom}–{c.classTo}
                  </div>
                </div>
                <form action={deleteLevelCharacterAction}>
                  <input type="hidden" name="characterId" value={c.id} />
                  <button className="btn btn-ghost px-2.5 py-1 text-[11px] text-rose-600">удалить</button>
                </form>
              </div>
            ))}
          </div>
        )}
      </section>
'''

s = s.replace("      </div>\n    </AppShell>", "      </div>\n" + section + "    </AppShell>", 1)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("levels page: characters section")