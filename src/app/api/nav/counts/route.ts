import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { canVerify, isAdmin } from "@/lib/roles";

export const dynamic = "force-dynamic";

/** Счётчики для бейджей в меню: новые заявки и отклики, ждущие проверки. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ pendingUsers: 0, pendingVerification: 0 }, { status: 401 });

  const [pendingUsers, pendingVerification] = await Promise.all([
    isAdmin(user.role) ? prisma.user.count({ where: { status: "PENDING" } }) : Promise.resolve(0),
    canVerify(user.role)
      ? prisma.taskApplication.count({ where: { status: "SUBMITTED" } })
      : Promise.resolve(0),
  ]);

  return NextResponse.json({ pendingUsers, pendingVerification });
}
