import { NextResponse, type NextRequest } from "next/server";
import { SignJWT, jwtVerify } from "jose";

const PROTECTED = ["/dashboard", "/deeds", "/tasks", "/marketplace", "/rating", "/profile", "/admin", "/reports"];
const ACCESS_TTL = 60 * 15;
const REFRESH_TTL = 60 * 60 * 24 * 30;

const encoder = new TextEncoder();

function secretKey() {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET is not configured");
  return encoder.encode(value);
}

async function sign(payload: { sub: string; role: string; type: string }, ttl: number) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(secretKey());
}

async function verify(token: string, type: "access" | "refresh") {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (!payload.sub || payload.type !== type) return null;
    return { sub: payload.sub as string, role: String(payload.role || "") };
  } catch {
    return null;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // ---------------------------------------------------------------
  // Уведомления о результате действия (?ok=/?error=) никогда не должны
  // попадать в адресную строку: перехватываем их здесь, кладём в cookie
  // и сразу редиректим на чистый URL. Клиент покажет тост из cookie.
  // ---------------------------------------------------------------
  const flashOk = req.nextUrl.searchParams.get("ok");
  const flashError = req.nextUrl.searchParams.get("error");
  if (flashOk || flashError) {
    const url = req.nextUrl.clone();
    url.searchParams.delete("ok");
    url.searchParams.delete("error");
    const response = NextResponse.redirect(url);
    const kind = flashError ? "error" : "ok";
    response.cookies.set("kp_flash", `${kind}:${encodeURIComponent((flashError || flashOk || "").slice(0, 300))}`, {
      path: "/",
      maxAge: 20,
      sameSite: "lax",
      httpOnly: false,
    });
    return response;
  }

  // Без AUTH_SECRET сессию проверить нельзя — не пускаем в приватные разделы
  // вместо того, чтобы молча принимать токены с пустым ключом.
  if (!process.env.AUTH_SECRET && pathname !== "/api/auth/refresh") {
    const failUrl = req.nextUrl.clone();
    failUrl.pathname = "/login";
    failUrl.searchParams.set("error", "server");
    return NextResponse.redirect(failUrl);
  }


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
    // все страницы, кроме статики и служебных API — чтобы вычищать ?ok=/?error= везде
    "/((?!_next/static|_next/image|icons|uploads|characters|api/proofs|api/files|api/events|favicon).*)",
  ],
};
