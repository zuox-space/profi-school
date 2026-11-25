import io

base = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src"

# 1) «Выдача наград» — доступна куратору
p = base + r"\components\AppShell.tsx"
s = io.open(p, encoding="utf-8").read()
s = s.replace('import { ROLE_LABEL, canVerify, isAdmin } from "@/lib/roles";', 'import { ROLE_LABEL, canIssue, canVerify, isAdmin } from "@/lib/roles";')
s = s.replace('{isAdmin(user.role) && (', '{canIssue(user.role) && (', 1)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("nav: issue visible for staff")

# 2) доказательства выполнения — в приватное хранилище
p = base + r"\lib\uploads.ts"
s = io.open(p, encoding="utf-8").read()
s += '''

/**
 * Фото-подтверждение выполнения: кладём ВНЕ public, чтобы файл нельзя было
 * открыть без сессии. Отдаётся через /api/proofs/[name] с проверкой прав.
 */
export async function saveProofImage(file: File): Promise<string | null> {
  if (!file || file.size === 0) return null;
  if (file.size > 6 * 1024 * 1024) return null;

  const ext = ALLOWED.get(file.type);
  if (!ext) return null;

  const buffer = Buffer.from(await file.arrayBuffer());
  const name = `${randomUUID()}.${ext}`;
  const dir = path.join(process.cwd(), "storage", "proofs");

  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), buffer);

  return `/api/proofs/${name}`;
}
'''
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("uploads: saveProofImage added")