import io, re

base = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src"

# 1) roles.ts: админ — только ADMIN, куратор получает «выдачу» и работу с наградами
p = base + r"\lib\roles.ts"
s = io.open(p, encoding="utf-8").read()
s = s.replace(
  'export const CAN_ADMIN: Role[] = [Role.CURATOR, Role.ADMIN];',
  'export const CAN_ADMIN: Role[] = [Role.ADMIN];\n\n/** Кто выдаёт награды по кодам и ведёт каталог наград. */\nexport const CAN_ISSUE: Role[] = [Role.CURATOR, Role.ADMIN];'
)
s = s.replace(
  '/** Полноценный доступ к администрированию — и у куратора, и у администратора. */',
  '/** Полноценный доступ к администрированию — только у администратора. */'
)
s = s.replace(
  'export function canManageTasks(role: Role) {',
  'export function canIssue(role: Role) {\n  return CAN_ISSUE.includes(role);\n}\n\nexport function canManageTasks(role: Role) {'
)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("roles.ts updated")

# 2) admin.ts: два гарда — guardAdmin и guardStaff
p = base + r"\app\actions\admin.ts"
s = io.open(p, encoding="utf-8").read()
s = s.replace(
  'import { isAdmin } from "@/lib/roles";',
  'import { isAdmin, isStaff } from "@/lib/roles";'
)
s = s.replace(
  'async function guard() {\n  const user = await getCurrentUser();\n  if (!user) redirect("/login");\n  if (!isAdmin(user.role)) redirect("/dashboard?error=forbidden");\n  return user;\n}',
  '''async function guardAdmin() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!isAdmin(user.role)) redirect("/dashboard?error=forbidden");
  return user;
}

/** Куратору доступны награды и выдача кодов, но не роли, блокировки и ставки. */
async function guardStaff() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!isStaff(user.role)) redirect("/dashboard?error=forbidden");
  return user;
}'''
)
# делим экшены: награды/выдача — staff, остальное — admin
staff_actions = [
  "createAwardAction", "updateAwardAction", "archiveAwardAction",
  "restoreAwardAction", "toggleAwardAction", "issueRedemptionAction", "lookupRedemptionAction",
]
text = s
for name in staff_actions:
    m = re.search(r"export async function " + name + r"\([^)]*\) \{\n(  const user = await guard\(\);\n)", text)
    if m:
        text = text[:m.start(1)] + "  const user = await guardStaff();\n" + text[m.end(1):]
text = text.replace("const user = await guard();", "const user = await guardAdmin();")
io.open(p, "w", encoding="utf-8", newline="\n").write(text)
print("admin.ts guards split; staff actions:",
      sum(1 for n in staff_actions if ("export async function " + n) in text))

# 3) /admin/redemptions доступна куратору
p = base + r"\app\admin\redemptions\page.tsx"
s = io.open(p, encoding="utf-8").read()
s = s.replace('import { requireAdmin } from "@/lib/session";', 'import { requireAnyRole } from "@/lib/session";')
s = re.sub(r"const user = await requireAdmin\(\);", 'const user = await requireAnyRole(["CURATOR", "ADMIN"]);', s)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("redemptions page: staff allowed")