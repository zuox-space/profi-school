import { NextResponse, type NextRequest } from "next/server";
import { SignJWT, jwtVerify } from "jose";

/**
 * Все разделы, где нужна сессия. Раньше список был неполным, из-за чего
 * /notifications, /support, /my-* и /applications через 15 минут простоя
 * выкидывали на /login, хотя refresh-cookie жила.
 */
const PROTECTED = [
  "/dashboard",
  "/deeds",
  "/tasks",
  "/marketplace",
  "/rating",
  "/profile",
  "/admin",
  "/reports",
  "/notifications",
  "/support",
  "/applications",
  "/my-applications",
  "/my-awards",
  "/my-history",
  "/history",
];

const PUBLIC = ["/", "/login", "/register", "/rules", "/terms", "/offline"];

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
    if (payload.type !== type) return null;
    return { sub: String(payload.sub || ""), role: String(payload.role || "") };
  } catch {
    return null;
  }
}

/** Cookie-заголовок запроса с подменёнными значениями (чтобы RSC видел свежие токены). */
function withUpdatedCookies(req: NextRequest, updates: Record<string, string>): Headers {
  const headers = new Headers(req.headers);
  const parts = req.cookies.getAll().map((cookie) =>
    cookie.name in updates ? `${cookie.name}=${updates[cookie.name]}` : `${cookie.name}=${cookie.value}`,
  );

  for (const [name, value] of Object.entries(updates)) {
    if (!req.cookies.getAll().some((c) => c.name === name)) parts.push(`${name}=${value}`);
  }

  headers.set("cookie", parts.join("; "));
  return headers;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // ---------------------------------------------------------------
  // Уведомления о результате действия (?ok=/?error=) никогда не должны
  // попадать в адресную строку: перехватываем, кладём в cookie и уходим на чистый URL.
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

  const isPublic = PUBLIC.some((p) => pathname === p) || pathname.startsWith("/api/");

  // Без AUTH_SECRET сессию проверить нельзя. Раньше здесь был редирект на
  // /login?error=server, а блок flash выше чистил ?error= — получался
  // бесконечный цикл редиректов на всём сайте. Теперь просто не пускаем.
  if (!process.env.AUTH_SECRET) {
    if (isPublic) return NextResponse.next();
    return new NextResponse("Сервер не настроен: отсутствует AUTH_SECRET", { status: 503 });
  }

  if (pathname === "/api/auth/refresh") return NextResponse.next();

  // страницы под сессией + SSE-канал (ему тоже нужен свежий access)
  const guarded = pathname === "/api/events" || PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/"));
  if (!guarded) {
    return NextResponse.next();
  }

  const access = req.cookies.get("kp_session")?.value;
  const refresh = req.cookies.get("kp_refresh")?.value;

  if (access && (await verify(access, "access"))) return NextResponse.next();

  // access истёк — молча выдаём новую пару по refresh
  if (refresh) {
    const session = await verify(refresh, "refresh");
    if (session) {
      const [newAccess, newRefresh] = await Promise.all([
        sign({ sub: session.sub, role: session.role, type: "access" }, ACCESS_TTL),
        sign({ sub: session.sub, role: session.role, type: "refresh" }, REFRESH_TTL),
      ]);

      // Ключевая деталь: обновлённые токены нужно подставить в запрос,
      // иначе серверный рендер этой же страницы прочитает СТАРЫЙ истёкший access
      // и выкинет пользователя на /login, хотя refresh уже сработал.
      const headers = withUpdatedCookies(req, { kp_session: newAccess, kp_refresh: newRefresh });
      const response = NextResponse.next({ request: { headers } });
      const opts = {
        httpOnly: true,
        sameSite: "lax" as const,
        secure: process.env.NODE_ENV === "production",
        path: "/",
      };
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
    "/((?!_next/static|_next/image|icons|uploads|characters|api/proofs|api/files|favicon).*)",
  ],
};
