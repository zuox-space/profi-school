import { NextResponse } from "next/server";
import { readRefreshSession, rotateSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Обновление сессии по refresh-токену.
 * Вызывается middleware и клиентом, когда access-токен истёк.
 */
export async function POST() {
  const refresh = await readRefreshSession();
  if (!refresh) return NextResponse.json({ ok: false, reason: "no_refresh" }, { status: 401 });

  const ok = await rotateSession();
  if (!ok) return NextResponse.json({ ok: false, reason: "inactive" }, { status: 401 });

  return NextResponse.json({ ok: true });
}

export async function GET() {
  return POST();
}
