import io, re, glob, os
base = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src\app"

targets = [
  "admin/categories/page.tsx", "admin/levels/page.tsx", "admin/redemptions/page.tsx",
  "admin/requests/page.tsx", "admin/staff/page.tsx", "admin/users/page.tsx",
  "dashboard/page.tsx", "marketplace/page.tsx", "profile/page.tsx",
  "tasks/new/page.tsx", "tasks/[id]/edit/page.tsx", "tasks/[id]/page.tsx", "tasks/page.tsx",
]
removed_total = 0
for rel in targets:
    path = os.path.join(base, rel.replace("/", os.sep))
    src = io.open(path, encoding="utf-8").read()
    lines = src.split("\n")
    out = []
    for line in lines:
        s = line.strip()
        drop = False
        if "searchParams.ok" in s or "searchParams.error" in s:
            drop = True
        if "<AdminAlerts" in s:
            drop = True
        # одиночные строки-хвосты от многострочных Alert
        if s in ('{" "}',):
            pass
        if drop:
            removed_total += 1
            continue
        out.append(line)
    text = "\n".join(out)
    io.open(path, "w", encoding="utf-8", newline="\n").write(text)
print("removed lines:", removed_total)