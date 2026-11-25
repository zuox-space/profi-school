import io
base = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src"

# 1) rate limit на сообщения поддержки
p = base + r"\app\actions\social.ts"
s = io.open(p, encoding="utf-8").read()
s = s.replace('import { isStaff } from "@/lib/roles";', 'import { isStaff } from "@/lib/roles";\nimport { rateLimit } from "@/lib/rate-limit";')
s = s.replace(
  '''export async function sendSupportMessageAction(formData: FormData) {
  const user = await requireUser();''',
  '''export async function sendSupportMessageAction(formData: FormData) {
  const user = await requireUser();
  if (!rateLimit(`chat:${user.id}`, 12, 60_000).ok) {
    redirect(isStaff(user.role) ? "/admin/support?error=rate-limited" : "/support?error=rate-limited");
  }'''
)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("support chat rate limit")

# 2) rate limit на сообщения в задании
p = base + r"\app\actions\tasks.ts"
s = io.open(p, encoding="utf-8").read()
s = s.replace('import { saveProofImage } from "@/lib/uploads";', 'import { saveProofImage } from "@/lib/uploads";\nimport { rateLimit } from "@/lib/rate-limit";')
marker = "export async function sendMessageAction(formData: FormData) {"
idx = s.index(marker)
after = s.index("{", idx) + 1
s = s[:after] + '''
  const current = await getCurrentUser();
  if (current && !rateLimit(`chat:${current.id}`, 12, 60_000).ok) {
    redirect("/support?error=rate-limited");
  }
''' + s[after:]
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("task chat rate limit")

# 3) тексты для нового кода ошибки
p = base + r"\lib\flash.ts"
s = io.open(p, encoding="utf-8").read()
if '"rate-limited"' not in s:
    s = s.replace('  rate: "Проверьте значение ставки.",', '  rate: "Проверьте значение ставки.",\n  "rate-limited": "Слишком много сообщений. Подождите минуту.",')
    io.open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("flash: rate-limited")

# 4) LiveRefresh на страницу поддержки
p = base + r"\app\support\page.tsx"
s = io.open(p, encoding="utf-8").read()
if "LiveRefresh" not in s:
    s = s.replace('import { ChatForm } from "@/components/ChatForm";', 'import { ChatForm } from "@/components/ChatForm";\nimport { LiveRefresh } from "@/components/LiveRefresh";')
    # вставим перед закрытием AppShell
    s = s.replace("    </AppShell>", "      <LiveRefresh intervalMs={5000} />\n    </AppShell>")
    io.open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("support: live refresh")

# 5) LiveRefresh на карточку задания (ученик с откликом)
p = base + '\\app\\tasks\\[id]\\page.tsx'
s = io.open(p, encoding="utf-8").read()
if "LiveRefresh" not in s:
    s = s.replace('import { ProofUploader } from "@/components/ProofUploader";', 'import { ProofUploader } from "@/components/ProofUploader";\nimport { LiveRefresh } from "@/components/LiveRefresh";')
    s = s.replace("    </AppShell>", "      <LiveRefresh intervalMs={5000} />\n    </AppShell>")
    io.open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("task page: live refresh")