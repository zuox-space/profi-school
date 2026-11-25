import io
path = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src\app\actions\auth.ts"
s = io.open(path, encoding="utf-8").read()

s = s.replace(
  'import { normalizeClassName } from "@/lib/classes";',
  'import { normalizeClassName } from "@/lib/classes";\nimport { headers } from "next/headers";\nimport { clientKey, rateLimit, resetRateLimit } from "@/lib/rate-limit";'
)

old = '''  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Проверьте данные" };

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });'''

new = '''  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Проверьте данные" };

  // Защита от перебора: 8 попыток на IP в минуту и 5 на конкретный e-mail.
  const ipKey = clientKey(headers(), "login-ip");
  const emailKey = `login-email:${parsed.data.email}`;
  const ipLimit = rateLimit(ipKey, 8, 60_000);
  const emailLimit = rateLimit(emailKey, 5, 60_000);
  if (!ipLimit.ok || !emailLimit.ok) {
    return { error: `Слишком много попыток входа. Повторите через ${Math.max(ipLimit.retryAfterSec, emailLimit.retryAfterSec)} с.` };
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });'''

if old not in s:
    # файл содержит русские строки в UTF-8; ищем по маркеру
    marker = '  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });'
    idx = s.index(marker)
    insert = '''  // Защита от перебора: 8 попыток на IP в минуту и 5 на конкретный e-mail.
  const ipKey = clientKey(headers(), "login-ip");
  const emailKey = `login-email:${parsed.data.email}`;
  const ipLimit = rateLimit(ipKey, 8, 60_000);
  const emailLimit = rateLimit(emailKey, 5, 60_000);
  if (!ipLimit.ok || !emailLimit.ok) {
    return { error: `Слишком много попыток входа. Повторите через ${Math.max(ipLimit.retryAfterSec, emailLimit.retryAfterSec)} с.` };
  }

'''
    s = s[:idx] + insert + s[idx:]
else:
    s = s.replace(old, new)

# успешный вход сбрасывает счётчик по e-mail
s = s.replace(
  '  await createSession(user.id, user.role);',
  '  resetRateLimit(`login-email:${parsed.data.email}`);\n  await createSession(user.id, user.role);'
)

io.open(path, "w", encoding="utf-8", newline="\n").write(s)
print("login rate limit added")