import { NextResponse, type NextRequest } from "next/server";
import { SignJWT, jwtVerify } from "jose";

const PROTECTED = ["/dashboard", "/deeds", "/tasks", "/marketplace", "/rating", "/profile", "/admin", "/reports"];
const ACCESS_TTL = 60 * 15;
const REFRESH_TTL = 60 * 60 * 24 * 30;

const encoder = new TextEncoder();

async function sign(payload: { sub: string; role: string; type: string }, ttl: number) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(encoder.encode(process.env.AUTH_SECRET || ""));
}

async function verify(token: string, type: "access" | "refresh") {
  try {
    const { payload } = await jwtVerify(token, encoder.encode(process.env.AUTH_SECRET || ""));
    if (!payload.sub || payload.type !== type) return null;
    return { sub: payload.sub as string, role: String(payload.role || "") };
  } catch {
    return null;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // публичный эндпоинт обновления токенов
  if (pathname === "/api/auth/refresh") return NextResponse.next();

  if (!PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return NextResponse.next();
  }

  const access = req.cookies.get("kp_session")?.value;
  const refresh = req.cookies.get("kp_refresh")?.value;

  if (access && (await verify(access, "access"))) return NextResponse.next();

  // access истёк — пробуем refresh и молча выдаём новую пару
  if (refresh) {
    const session = await verify(refresh, "refresh");
    if (session) {
      const [newAccess, newRefresh] = await Promise.all([
        sign({ sub: session.sub, role: session.role, type: "access" }, ACCESS_TTL),
        sign({ sub: session.sub, role: session.role, type: "refresh" }, REFRESH_TTL),
      ]);

      const response = NextResponse.next();
      const opts = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };
      response.cookies.set("kp_session", newAccess, { ...opts, maxAge: ACCESS_TTL });
      response.cookies.set("kp_refresh", newRefresh, { ...opts, maxAge: REFRESH_TTL });
      return response;
    }
  }

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/deeds/:path*",
    "/tasks/:path*",
    "/marketplace/:path*",
    "/rating/:path*",
    "/profile/:path*",
    "/admin/:path*",
    "/reports/:path*",
    "/api/auth/refresh",
  ],
};
