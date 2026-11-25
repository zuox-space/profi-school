import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession, verifyPassword } from "@/lib/auth";

const schema = z.object({ email: z.string().min(3), password: z.string().min(1) });

export async function POST(req: Request) {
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

  await createSession(user.id, user.role);
  return NextResponse.json({
    ok: true,
    user: { id: user.id, fullName: user.fullName, role: user.role, balance: user.balance },
  });
}
