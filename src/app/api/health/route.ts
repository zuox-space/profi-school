import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Проверка живости контейнера: приложение и база. */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, db: "up", time: new Date().toISOString() });
  } catch (error) {
    return NextResponse.json(
      { ok: false, db: "down", error: String(error).slice(0, 200) },
      { status: 503 },
    );
  }
}
