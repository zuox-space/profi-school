import io
path = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src\app\profile\page.tsx"
s = io.open(path, encoding="utf-8").read()

# обернуть карточку профиля и быстрый доступ в одну левую колонку
s = s.replace(
  '        {/* карточка пользователя */}\n        <section className="card overflow-hidden lg:col-span-5">',
  '        {/* левая колонка: карточка профиля и быстрый доступ */}\n        <div className="min-w-0 space-y-4 lg:col-span-5">\n        <section className="card overflow-hidden">',
  1,
)
s = s.replace(
  '          <section className="card overflow-hidden mt-4">',
  '          <section className="card overflow-hidden">',
  1,
)

# закрыть обёртку после блока быстрого доступа
marker = "          </section>\n\n          <section className=\"card card-pad space-y-2\">"
if marker in s:
    s = s.replace(marker, '          </section>\n        </div>\n\n          <section className="card card-pad space-y-2">', 1)
else:
    # вариант: быстрый доступ теперь перед «Безопасностью»
    idx = s.index('<div className="text-sm font-semibold text-brand-900">Безопасность</div>')
    close = s.rindex("          </section>\n", 0, idx)
    s = s[: close + len("          </section>\n")] + "        </div>\n" + s[close + len("          </section>\n"):]

io.open(path, "w", encoding="utf-8", newline="\n").write(s)
print("wrapped")