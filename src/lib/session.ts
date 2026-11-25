import "server-only";
import { redirect } from "next/navigation";
import type { Role, User } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { canVerify, isAdmin } from "@/lib/roles";

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (!isAdmin(user.role)) redirect("/dashboard?error=forbidden");
  return user;
}

export async function requireVerifier(): Promise<User> {
  const user = await requireUser();
  if (!canVerify(user.role)) redirect("/dashboard?error=forbidden");
  return user;
}

export async function requireStudent(): Promise<User> {
  const user = await requireUser();
  if (user.role !== "STUDENT") redirect("/dashboard?error=student-only");
  return user;
}

export async function requireAnyRole(roles: Role[]): Promise<User> {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect("/dashboard?error=forbidden");
  return user;
}
