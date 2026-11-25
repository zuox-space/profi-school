import "server-only";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { Role, User } from "@prisma/client";
import { prisma } from "@/lib/db";

/** Access-токен живёт 15 минут и обновляется автоматически по refresh-токену. */
export const ACCESS_COOKIE = "kp_session";
export const REFRESH_COOKIE = "kp_refresh";
export const ACCESS_TTL = 60 * 15;
export const REFRESH_TTL = 60 * 60 * 24 * 30;

export type SessionPayload = { sub: string; role: Role };

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET не задан в .env");
  return new TextEncoder().encode(s);
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

async function signToken(payload: SessionPayload, ttl: number, type: "access" | "refresh") {
  return new SignJWT({ role: payload.role, type })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(secret());
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

/** Выдаёт пару токенов: короткий access и длинный refresh. */
export async function createSession(userId: string, role: Role) {
  const [access, refresh] = await Promise.all([
    signToken({ sub: userId, role }, ACCESS_TTL, "access"),
    signToken({ sub: userId, role }, REFRESH_TTL, "refresh"),
  ]);

  const jar = cookies();
  jar.set(ACCESS_COOKIE, access, cookieOptions(ACCESS_TTL));
  jar.set(REFRESH_COOKIE, refresh, cookieOptions(REFRESH_TTL));
}

export async function destroySession() {
  const jar = cookies();
  jar.delete(ACCESS_COOKIE);
  jar.delete(REFRESH_COOKIE);
}

async function verifyToken(token: string, expected: "access" | "refresh"): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub || payload.type !== expected) return null;
    return { sub: payload.sub, role: payload.role as Role };
  } catch {
    return null;
  }
}

export async function readSession(): Promise<SessionPayload | null> {
  const token = cookies().get(ACCESS_COOKIE)?.value;
  if (!token) return null;
  return verifyToken(token, "access");
}

export async function readRefreshSession(): Promise<SessionPayload | null> {
  const token = cookies().get(REFRESH_COOKIE)?.value;
  if (!token) return null;
  return verifyToken(token, "refresh");
}

/** Меняет refresh-токен на новую пару (используется в /api/auth/refresh и middleware). */
export async function rotateSession(): Promise<boolean> {
  const refresh = await readRefreshSession();
  if (!refresh) return false;

  const user = await prisma.user.findUnique({ where: { id: refresh.sub } });
  if (!user || user.status !== "ACTIVE") return false;

  await createSession(user.id, user.role);
  return true;
}

/** Текущий пользователь из БД (свежие роль и статус) или null. */
export async function getCurrentUser(): Promise<User | null> {
  const session = await readSession();
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.sub } });
  if (!user || user.status !== "ACTIVE") return null;
  return user;
}

export { verifyToken as verifySessionToken, signToken as signSessionToken, cookieOptions as sessionCookieOptions, secret as sessionSecret };
