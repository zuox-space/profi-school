"use server";

import { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { flashRedirect } from "@/lib/flash-server";
import { z } from "zod";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { levelFor } from "@/lib/points";
import { normalizeClassName } from "@/lib/classes";
import { headers } from "next/headers";
import { clientKey, rateLimit, resetRateLimit } from "@/lib/rate-limit";

export type AuthState = { error?: string; ok?: string };

const registerSchema = z.object({
  fullName: z.string().min(3, "Укажите фамилию и имя").max(120),
  email: z.string().email("Некорректный e-mail"),
  password: z.string().min(6, "Пароль не короче 6 символов").max(72),
  kind: z.literal("student").optional(),
  className: z.string().max(20).optional(),
  maxId: z.string().max(64).optional(),
});

export async function registerAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  // без лимита регистрация превращается в бесплатный генератор заявок
  if (!rateLimit(clientKey(headers(), "reg-ip"), 5, 600_000).ok) {
    return { error: "Слишком много заявок с этого адреса. Попробуйте позже." };
  }

  const parsed = registerSchema.safeParse({
    fullName: String(formData.get("fullName") || "").trim(),
    email: String(formData.get("email") || "").trim().toLowerCase(),
    password: String(formData.get("password") || ""),
    kind: "student" as const,
    className: String(formData.get("className") || "").trim() || undefined,
    maxId: String(formData.get("maxId") || "").trim() || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Проверьте данные формы" };
  }

  const d = parsed.data;

  // пароли должны совпадать — проверяем и на сервере, не только в браузере
  const confirmPassword = String(formData.get("confirmPassword") || "");
  if (confirmPassword && confirmPassword !== d.password) {
    return { error: "Пароли не совпадают" };
  }

  // Класс хранится строго в формате 10А / 5А / 8А
  if (!d.className) return { error: "Укажите класс, например 10А" };
  const className = normalizeClassName(d.className);
  if (!className) {
    return { error: "Класс в формате 10А: число от 1 до 11 и буква, например 5А" };
  }

  try {
    await prisma.user.create({
      data: {
        email: d.email,
        passwordHash: await hashPassword(d.password),
        fullName: d.fullName,
        role: "STUDENT",
        status: "PENDING",
        className,
        nickname: makeNickname(d.fullName),
        level: levelFor(0).name,
        maxId: d.maxId,
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const field = String((e.meta as { target?: string[] } | undefined)?.target || "");
      if (field.includes("max_id") || field.includes("maxId")) return { error: "Этот аккаунт MAX уже привязан" };
      if (field.includes("external_id") || field.includes("externalId")) return { error: "Такой внешний ID уже используется" };
      return { error: "Аккаунт с таким e-mail уже существует" };
    }
    return { error: "Не удалось создать аккаунт. Попробуйте ещё раз" };
  }

  flashRedirect("/login", "ok", "registered");
}

const loginSchema = z.object({
  email: z.string().min(3, "Введите логин или почту"),
  password: z.string().min(1, "Введите пароль"),
});

export async function loginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = loginSchema.safeParse({
    email: String(formData.get("email") || "").trim().toLowerCase(),
    password: String(formData.get("password") || ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Проверьте данные" };

  // Защита от перебора: 8 попыток на IP в минуту и 5 на конкретный e-mail.
  const ipKey = clientKey(headers(), "login-ip");
  const emailKey = `login-email:${parsed.data.email}`;
  const ipLimit = rateLimit(ipKey, 50, 60_000);
  const emailLimit = rateLimit(emailKey, 10, 60_000);
  if (!ipLimit.ok || !emailLimit.ok) {
    return { error: `Слишком много попыток входа. Повторите через ${Math.max(ipLimit.retryAfterSec, emailLimit.retryAfterSec)} с.` };
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!user) return { error: "Аккаунт не найден" };

  const ok = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!ok) return { error: "Неверный пароль" };

  if (user.status === "PENDING") {
    return { error: "Заявка ещё не подтверждена администратором школы" };
  }
  if (user.status === "REJECTED") {
    return { error: `Заявка отклонена${user.rejectionNote ? `: ${user.rejectionNote}` : ""}` };
  }
  if (user.status === "BLOCKED") {
    return { error: "Аккаунт заблокирован. Обратитесь к администратору школы" };
  }

  resetRateLimit(`login-email:${parsed.data.email}`);
  // не держим «занятый» IP-счётчик после успешного входа (компьютерный класс за NAT)
  resetRateLimit(ipKey);
  await createSession(user.id, user.role);
  // сотрудник, которому выдали разовый пароль, сначала меняет его
  if (user.mustChangePassword) flashRedirect("/profile", "error", "password-required");
  redirect("/dashboard");
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

function makeNickname(fullName: string) {
  const parts = fullName.trim().split(/\s+/);
  const first = parts[1] || parts[0] || "Ученик";
  const last = parts[0] || "";
  const tail = last.slice(0, 1).toUpperCase();
  return `${first} ${tail}.`;
}
