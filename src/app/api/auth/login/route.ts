import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession, verifyPassword } from "@/lib/auth";
import { clientKey, rateLimit, resetRateLimit } from "@/lib/rate-limit";

const schema = z.object({ email: z.string().min(3), password: z.string().min(1) });

export async function POST(req: Request) {
  const ipKey = clientKey(req.headers, "login-ip");
  const ipLimit = rateLimit(ipKey, 8, 60_000);
  if (!ipLimit.ok) {
    return NextResponse.json({ error: `Слишком много попыток. Повторите через ${ipLimit.retryAfterSec} с.` }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Некорректные данные" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return NextResponse.json({ error: "Неверный логин или пароль" }, { status: 401 });
  }
  if (user.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "Аккаунт не активирован", status: user.status },
      { status: 403 },
    );
  }

  resetRateLimit(ipKey);
  await createSession(user.id, user.role);
  return NextResponse.json({
    ok: true,
    user: { id: user.id, fullName: user.fullName, role: user.role, balance: user.balance },
  });
}
