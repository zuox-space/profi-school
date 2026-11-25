import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAdmin, canVerify } from "@/lib/roles";
import { getCurrentUser } from "@/lib/auth";

/** Сводка для дашборда: используется в тестах и внешних виджетах. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const [students, deeds, pending, points, awards] = await Promise.all([
    prisma.user.count({ where: { role: "STUDENT", status: "ACTIVE" } }),
    prisma.deed.count({ where: { status: "APPROVED" } }),
    prisma.deed.count({ where: { status: "PENDING" } }),
    prisma.transaction.aggregate({ where: { amount: { gt: 0 } }, _sum: { amount: true } }),
    prisma.award.count({ where: { isActive: true } }),
  ]);

  return NextResponse.json({
    viewer: { role: user.role, canVerify: canVerify(user.role), isAdmin: isAdmin(user.role) },
    students,
    approvedDeeds: deeds,
    pendingDeeds: pending,
    totalPoints: points._sum.amount ?? 0,
    activeAwards: awards,
  });
}
