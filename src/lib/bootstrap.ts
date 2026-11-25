import "server-only";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";

export const BOOTSTRAP_LOGIN = process.env.ADMIN_LOGIN || "admin";
export const BOOTSTRAP_PASSWORD = process.env.ADMIN_PASSWORD || "admin";

/**
 * Первый администратор берётся из env (ADMIN_LOGIN / ADMIN_PASSWORD).
 * Если в базе ещё нет ни одного администратора — создаём его при первом заходе на /login.
 */
export async function ensureBootstrapAdmin(): Promise<void> {
  const existing = await prisma.user.findFirst({ where: { role: "ADMIN", status: "ACTIVE" } });
  if (existing) return;

  const email = BOOTSTRAP_LOGIN.toLowerCase();
  const passwordHash = await bcrypt.hash(BOOTSTRAP_PASSWORD, 10);

  await prisma.user.upsert({
    where: { email },
    update: { role: "ADMIN", status: "ACTIVE", passwordHash },
    create: {
      email,
      passwordHash,
      fullName: "Администратор школьной системы",
      role: "ADMIN",
      status: "ACTIVE",
      externalId: "BOOTSTRAP-ADMIN",
      mustChangePassword: false,
      approvedAt: new Date(),
    },
  });
}
