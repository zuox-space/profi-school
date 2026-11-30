import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/**
 * Показать тост о результате действия и уйти на страницу без параметров в адресе.
 * Сообщение кладём в cookie: FlashToasts прочитает его, а URL останется чистым.
 */
export function flashRedirect(path: string, kind: "ok" | "error", code: string): never {
  cookies().set("kp_flash", `${kind}:${encodeURIComponent(String(code).slice(0, 300))}`, {
    path: "/",
    maxAge: 20,
    sameSite: "lax",
    httpOnly: false,
  });
  redirect(path);
}
