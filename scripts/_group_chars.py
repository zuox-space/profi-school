import io
base = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src"

# action: та же пара (уровень + диапазон) обновляется, а не дублируется
p = base + r"\app\actions\admin.ts"
s = io.open(p, encoding="utf-8").read()
s = s.replace('''  if (id) {
    await prisma.levelCharacter.update({ where: { id }, data: { levelId, classFrom, classTo, imageUrl } });
  } else {
    await prisma.levelCharacter.create({ data: { levelId, classFrom, classTo, imageUrl } });
  }''',
'''  const existing = id
    ? await prisma.levelCharacter.findUnique({ where: { id } })
    : await prisma.levelCharacter.findFirst({ where: { levelId, classFrom, classTo } });

  if (existing) {
    await prisma.levelCharacter.update({ where: { id: existing.id }, data: { levelId, classFrom, classTo, imageUrl } });
  } else {
    await prisma.levelCharacter.create({ data: { levelId, classFrom, classTo, imageUrl } });
  }''')
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("action: upsert by level+range")

# страница: группировка по уровням
p = base + r"\app\admin\levels\page.tsx"
s = io.open(p, encoding="utf-8").read()
s = s.replace('''    prisma.levelCharacter.findMany({
      include: { level: true },
      orderBy: [{ classFrom: "asc" }, { createdAt: "asc" }],
    }),''',
'''    prisma.levelCharacter.findMany({
      include: { level: true },
      orderBy: [{ level: { minTotalEarned: "asc" } }, { classFrom: "asc" }, { createdAt: "asc" }],
    }),''')

start = s.index('          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">')
end = s.index('        )}', start)
new = '''          <div className="space-y-3">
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
                        <img src={c.imageUrl} alt="" className="h-12 w-12 shrink-0 object-contain" />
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
'''
s = s[:start] + new + s[end:]
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("page: grouped by level")