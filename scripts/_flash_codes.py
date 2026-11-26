import io
base = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src"

p = base + r"\lib\flash.ts"
s = io.open(p, encoding="utf-8").read()
if '"no-image"' not in s:
    s = s.replace('  "not-found": "Не нашли такую запись — возможно, её удалили.",',
                  '  "not-found": "Не нашли такую запись — возможно, её удалили.",\n  "no-image": "Прикрепите фото персонажа.",\n  "class-format-range": "Классы указываются от 1 до 11, «с» не больше «по».",')
    io.open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("flash: codes added")

p = base + r"\app\actions\admin.ts"
s = io.open(p, encoding="utf-8").read()
s = s.replace('if (!Number.isFinite(classFrom) || classFrom < 1 || classFrom > 11) redirect("/admin/levels?error=class-format");',
              'if (!Number.isFinite(classFrom) || classFrom < 1 || classFrom > 11) redirect("/admin/levels?error=class-format-range");')
s = s.replace('if (!Number.isFinite(classTo) || classTo < classFrom || classTo > 11) redirect("/admin/levels?error=class-format");',
              'if (!Number.isFinite(classTo) || classTo < classFrom || classTo > 11) redirect("/admin/levels?error=class-format-range");')
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("admin action: range error code")