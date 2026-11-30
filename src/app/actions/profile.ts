"use server";

import path from "node:path";
import { flashRedirect } from "@/lib/flash-server";
import { mkdir as _mkdir, writeFile as _writeFile } from "node:fs/promises";

const fs = { mkdir: _mkdir, writeFile: _writeFile };

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser, hashPassword, verifyPassword } from "@/lib/auth";
import type { AuthState } from "@/app/actions/auth";

export async function updateProfileAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const nickname = String(formData.get("nickname") || "").trim().slice(0, 40);
  const hide = formData.get("hideFromRating") === "on";

  await prisma.user.update({
    where: { id: user.id },
    data: { nickname: nickname || null, hideFromRating: hide },
  });
  revalidatePath("/profile");
  revalidatePath("/rating");
  flashRedirect(`/profile`, "ok", "profile");
}

export async function changePasswordAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Сессия истекла, войдите заново" };

  const current = String(formData.get("current") || "");
  const next = String(formData.get("next") || "");
  const repeat = String(formData.get("repeat") || "");

  if (next.length < 6) return { error: "Новый пароль должен быть не короче 6 символов" };
  if (next !== repeat) return { error: "Пароли не совпадают" };

  const ok = await verifyPassword(current, user.passwordHash);
  if (!ok) return { error: "Текущий пароль указан неверно" };

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(next), mustChangePassword: false },
  });

  revalidatePath("/profile");
  return { ok: "password" };
}
/** Сохраняет фото профиля: обрезанный квадрат из формы кладём в public/uploads/avatars. */
export async function updateAvatarAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const file = formData.get("avatar");
  if (!(file instanceof File) || file.size === 0) flashRedirect(`/profile`, "error", "avatar");

  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.byteLength > 3 * 1024 * 1024) flashRedirect(`/profile`, "error", "avatar-big");

  const dir = path.join(process.cwd(), "public", "uploads", "avatars");
  await fs.mkdir(dir, { recursive: true });
  const fileName = `${user.id}-${Date.now()}.png`;
  await fs.writeFile(path.join(dir, fileName), bytes);

  await prisma.user.update({ where: { id: user.id }, data: { avatarUrl: `/uploads/avatars/${fileName}` } });
  revalidatePath("/profile");
  revalidatePath("/dashboard");
  flashRedirect(`/profile`, "ok", "avatar");
}