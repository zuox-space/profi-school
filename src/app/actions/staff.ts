"use server";

import { randomInt } from "crypto";
import { flashRedirect } from "@/lib/flash-server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/roles";
import { hashPassword } from "@/lib/auth";
import type { Role } from "@prisma/client";

const STAFF_ROLES: Role[] = ["CURATOR", "ADMIN"];

async function guard() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!isAdmin(user.role)) flashRedirect(`/dashboard`, "error", "forbidden");
  return user;
}

/** Шестизначный разовый пароль. */
function generatePassword(): string {
  return String(randomInt(100000, 1000000));
}

/** Создание сотрудника администратором: аккаунт активен, пароль разовый. */
export async function createStaffAction(formData: FormData) {
  const admin = await guard();
  const fullName = String(formData.get("fullName") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const role = String(formData.get("role") || "CURATOR") as Role;
  const position = String(formData.get("position") || "").trim();
  const externalId = String(formData.get("externalId") || "").trim();
  const maxId = String(formData.get("maxId") || "").trim();

  if (fullName.length < 3) flashRedirect(`/admin/staff`, "error", "name");
  if (!/^[^@\s]+@[^@\s]+\.[a-zа-я]{2,}$/i.test(email)) flashRedirect(`/admin/staff`, "error", "email");
  if (!STAFF_ROLES.includes(role)) flashRedirect(`/admin/staff`, "error", "role");

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) flashRedirect(`/admin/staff`, "error", "exists");

  const password = generatePassword();

  const created = await prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword(password),
      fullName,
      role,
      status: "ACTIVE",
      position: position || "Сотрудник школы",
      externalId: externalId || null,
      maxId: maxId || null,
      mustChangePassword: true,
      approvedAt: new Date(),
      approvedById: admin.id,
    },
  });

  await prisma.auditLog.create({
    data: { actorId: admin.id, action: "STAFF_CREATED", entity: "User", entityId: created.id, meta: { email, role } },
  });

  revalidatePath("/admin/staff");
  revalidatePath("/admin/users");
  flashRedirect(`/admin/staff`, "ok", "created");
}

/** Сброс пароля: выдаётся новый разовый, старый перестаёт работать. */
export async function resetStaffPasswordAction(formData: FormData) {
  const admin = await guard();
  const id = String(formData.get("userId") || "");
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) flashRedirect(`/admin/staff`, "error", "not-found");

  const password = generatePassword();
  await prisma.user.update({
    where: { id },
    data: { passwordHash: await hashPassword(password), mustChangePassword: true },
  });

  await prisma.auditLog.create({
    data: { actorId: admin.id, action: "STAFF_PASSWORD_RESET", entity: "User", entityId: id },
  });

  revalidatePath("/admin/staff");
  flashRedirect(`/admin/staff`, "ok", "reset");
}
