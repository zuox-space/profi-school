import io
base = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src"

def patch(path, pairs):
    p = base + path
    s = io.open(p, encoding="utf-8").read()
    for old, new in pairs:
        if old not in s:
            print("MISS", path, old[:50])
        s = s.replace(old, new)
    io.open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("patched", path)

patch(r"\app\marketplace\page.tsx", [
  ('<select name="sort" defaultValue={sort}', '<select name="sort" aria-label="Сортировка наград" defaultValue={sort}'),
])
patch(r"\app\admin\users\page.tsx", [
  ('<select name="role" defaultValue={u.role}', '<select name="role" aria-label="Роль пользователя" defaultValue={u.role}'),
])
patch(r"\app\admin\requests\page.tsx", [
  ('<select name="role" defaultValue={u.role}', '<select name="role" aria-label="Роль пользователя" defaultValue={u.role}'),
])
patch(r"\app\admin\staff\page.tsx", [
  ('<select id="role" name="role"', '<select id="role" name="role" aria-label="Роль сотрудника"'),
])

# контраст: чуть темнее приглушённый цвет
p = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\tailwind.config.ts"
s = io.open(p, encoding="utf-8").read()
s = s.replace('400: "#3F7B99",', '400: "#356E8A",')
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("tailwind: brand-400 darkened for contrast")