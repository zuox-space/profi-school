import io
p = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src\middleware.ts"
s = io.open(p, encoding="utf-8").read()

# секрет обязателен: без него не подписываем и не пускаем в приватные разделы
s = s.replace(
  'async function sign(payload: { sub: string; role: string; type: string }, ttl: number) {\n  return new SignJWT(payload)',
  'function secretKey() {\n  const value = process.env.AUTH_SECRET;\n  if (!value) throw new Error("AUTH_SECRET is not configured");\n  return encoder.encode(value);\n}\n\nasync function sign(payload: { sub: string; role: string; type: string }, ttl: number) {\n  return new SignJWT(payload)'
)
s = s.replace(".sign(encoder.encode(process.env.AUTH_SECRET || \"\"));", ".sign(secretKey());")
s = s.replace("await jwtVerify(token, encoder.encode(process.env.AUTH_SECRET || \"\"));", "await jwtVerify(token, secretKey());")

# fail-closed при отсутствии секрета
s = s.replace(
  'export async function middleware(req: NextRequest) {\n  const { pathname } = req.nextUrl;',
  '''export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Без AUTH_SECRET сессию проверить нельзя — не пускаем в приватные разделы
  // вместо того, чтобы молча принимать токены с пустым ключом.
  if (!process.env.AUTH_SECRET && pathname !== "/api/auth/refresh") {
    const failUrl = req.nextUrl.clone();
    failUrl.pathname = "/login";
    failUrl.searchParams.set("error", "server");
    return NextResponse.redirect(failUrl);
  }
'''
)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("middleware: fail-closed secret")

# security headers
p = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\next.config.mjs"
s = io.open(p, encoding="utf-8").read()
if "Content-Security-Policy" not in s:
    s = s.replace(
      '  async headers() {\n    return [',
      '''  async headers() {
    const securityHeaders = [
      // Next.js инлайнит скрипты гидратации, поэтому 'unsafe-inline' для script-src;
      // 'unsafe-eval' нужен только в dev для react-refresh.
      {
        key: "Content-Security-Policy",
        value: [
          "default-src 'self'",
          `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"}`,
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob: https:",
          "font-src 'self' data:",
          "connect-src 'self'",
          "frame-ancestors 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join("; "),
      },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
    ];

    return [
      { source: "/:path*", headers: securityHeaders },'''
    )
    io.open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("next.config: security headers")