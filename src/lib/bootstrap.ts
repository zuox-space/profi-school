import "server-only";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";

export const BOOTSTRAP_LOGIN = process.env.ADMIN_LOGIN || "admin";
export const BOOTSTRAP_PASSWORD = process.env.ADMIN_PASSWORD || "";

const MIN_PASSWORD_LENGTH = 12;

/**
 * Первый администратор берётся из env (ADMIN_LOGIN / ADMIN_PASSWORD).
 *
 * Важно (раньше это была уязвимость): функция срабатывала, как только в базе
 * не оставалось ни одного АКТИВНОГО админа, и перезаписывала пароль аккаунта
 * значением из env — то есть понижение последнего админа открывало вход
 * по паролю из .env. Теперь:
 *  - админ создаётся только если в базе нет НИ ОДНОГО пользователя с ролью ADMIN;
 *  - существующий аккаунт никогда не перезаписывается;
 *  - пустой или короткий ADMIN_PASSWORD аккаунт не создаёт.
 */
export async function ensureBootstrapAdmin(): Promise<void> {
  const anyAdmin = await prisma.user.findFirst({ where: { role: "ADMIN" }, select: { id: true } });
  if (anyAdmin) return;

  if (BOOTSTRAP_PASSWORD.length < MIN_PASSWORD_LENGTH) return;

  const email = BOOTSTRAP_LOGIN.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) return; // не трогаем существующий аккаунт

  const passwordHash = await bcrypt.hash(BOOTSTRAP_PASSWORD, 10);

  await prisma.user.create({
    data: {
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
