import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAdmin, canVerify, isStaff } from "@/lib/roles";
import { getCurrentUser } from "@/lib/auth";

/** Сводка для дашборда: используется в тестах и внешних виджетах. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  // Агрегаты по всей школе — только сотрудникам (куратор/админ).
  // Ученик получает лишь свои показатели, чтобы не раскрывать данные других.
  if (!isStaff(user.role)) {
    const [ownAwards, ownApplications] = await Promise.all([
      prisma.redemption.count({ where: { userId: user.id } }),
      prisma.taskApplication.count({ where: { studentId: user.id } }),
    ]);
    return NextResponse.json({
      viewer: { role: user.role, canVerify: false, isAdmin: false },
      balance: user.balance,
      totalEarned: user.totalEarned,
      level: user.level,
      redemptions: ownAwards,
      applications: ownApplications,
    });
  }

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
