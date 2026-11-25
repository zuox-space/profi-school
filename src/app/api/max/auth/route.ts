import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { validateMaxInitData } from "@/lib/max";

export const dynamic = "force-dynamic";

/**
 * Вход через мини-приложение MAX.
 * Клиент присылает WebApp.initData, сервер проверяет подпись токеном бота
 * и находит аккаунт по полю max_id.
 */
export async function POST(request: Request) {
  const botToken = process.env.MAX_BOT_TOKEN || "";
  let initData = "";

  try {
    const body = (await request.json()) as { initData?: string };
    initData = String(body.initData || "");
  } catch {
    return NextResponse.json({ ok: false, reason: "bad_request" }, { status: 400 });
  }

  const result = validateMaxInitData(initData, botToken);
  if (!result.ok) {
    return NextResponse.json({ ok: false, reason: result.reason }, { status: 401 });
  }

  const maxId = String(result.user.id);
  const user = await prisma.user.findUnique({ where: { maxId } });

  if (!user) {
    return NextResponse.json({
      ok: false,
      reason: "not_linked",
      maxId,
      name: [result.user.firstName, result.user.lastName].filter(Boolean).join(" "),
    });
  }

  if (user.status === "PENDING") {
    return NextResponse.json({ ok: false, reason: "pending" }, { status: 403 });
  }
  if (user.status !== "ACTIVE") {
    return NextResponse.json({ ok: false, reason: "blocked" }, { status: 403 });
  }

  await createSession(user.id, user.role);

  return NextResponse.json({ ok: true, role: user.role, name: user.fullName });
}
