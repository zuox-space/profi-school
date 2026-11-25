import io
base = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src"

# 1) уровни: на мобильном — две колонки, имя на всю ширину
p = base + r"\app\admin\levels\page.tsx"
s = io.open(p, encoding="utf-8").read()
s = s.replace(
  'className="card flex flex-wrap items-end gap-3 p-4"',
  'className="card grid grid-cols-2 items-end gap-3 p-4 sm:flex sm:flex-wrap"'
)
s = s.replace(
  '<div className="min-w-0 flex-1">\n                <label className="label text-xs">Название</label>',
  '<div className="col-span-2 min-w-0 sm:flex-1">\n                <label className="label text-xs">Название</label>'
)
s = s.replace('<div className="w-28">', '<div className="w-full sm:w-28">')
s = s.replace('<div className="w-14">', '<div className="w-full sm:w-14">')
s = s.replace(
  '<button className="btn btn-ghost mb-0.5 min-h-[32px] px-3 py-1.5 text-xs">сохранить</button>',
  '<button className="btn btn-ghost col-span-2 mb-0.5 min-h-[34px] w-full px-3 py-1.5 text-xs sm:col-span-1 sm:w-auto">сохранить</button>'
)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("levels form: mobile layout")

# 2) сводка куратора: три метрики в ряд и на мобильном
p = base + r"\app\dashboard\page.tsx"
s = io.open(p, encoding="utf-8").read()
s = s.replace('<div className="mt-2 grid gap-2 sm:grid-cols-3">', '<div className="mt-2 grid grid-cols-3 gap-2">')
s = s.replace(
  '<div className="text-xs text-brand-400">Открытых заданий</div>\n                  <div className="text-lg font-bold text-brand-900">{tasksCount}</div>',
  '<div className="text-[11px] leading-tight text-brand-400">Открытых заданий</div>\n                  <div className="text-base font-bold text-brand-900">{tasksCount}</div>'
)
s = s.replace(
  '<div className="text-xs text-brand-400">Откликов ждут</div>\n                  <div className="text-lg font-bold text-amber-600">{pendingApplications.length}</div>',
  '<div className="text-[11px] leading-tight text-brand-400">Откликов ждут</div>\n                  <div className="text-base font-bold text-amber-600">{pendingApplications.length}</div>'
)
s = s.replace(
  '<div className="text-xs text-brand-400">Заявок на регистрацию</div>\n                  <div className="text-lg font-bold text-brand-900">{pendingUsers}</div>',
  '<div className="text-[11px] leading-tight text-brand-400">Заявок на регистрацию</div>\n                  <div className="text-base font-bold text-brand-900">{pendingUsers}</div>'
)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("dashboard summary: 3 columns on mobile")