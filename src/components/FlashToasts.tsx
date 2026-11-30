"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { FLASH_ERROR, FLASH_OK } from "@/lib/flash";

const COOKIE = "kp_flash";

function readFlash(): { kind: "ok" | "error"; code: string } | null {
  const entry = document.cookie.split("; ").find((part) => part.startsWith(`${COOKIE}=`));
  if (!entry) return null;
  document.cookie = `${COOKIE}=; Max-Age=0; path=/`;
  let raw: string;
  try {
    raw = decodeURIComponent(entry.slice(COOKIE.length + 1));
  } catch {
    return null; // битое значение cookie — молча игнорируем
  }
  const [kind, ...rest] = raw.split(":");
  const code = rest.join(":");
  if (!code) return null;
  return { kind: kind === "error" ? "error" : "ok", code };
}

function messageFor(kind: "ok" | "error", code: string): string {
  const map = kind === "error" ? FLASH_ERROR : FLASH_OK;
  if (map[code]) return map[code];
  // код может быть уже готовым текстом (например «Категория не найдена»)
  return /[А-Яа-яЁё\s]/.test(code) ? code : kind === "error" ? "Не удалось выполнить действие." : "Готово.";
}

/**
 * Показывает результат действия из cookie `kp_flash` всплывающим уведомлением.
 * Сами параметры `?ok=`/`?error=` вычищает middleware — в адресной строке их не видно никогда.
 */
export function FlashToasts() {
  const pathname = usePathname();
  const lastPath = useRef<string>("");

  useEffect(() => {
    lastPath.current = pathname;

    const show = () => {
      const flash = readFlash();
      if (!flash) return;
      const text = messageFor(flash.kind, flash.code);
      if (flash.kind === "error") toast.error(text);
      else toast.success(text);
    };

    show();
    // Лёгкий опрос нужен потому, что server action редиректит на ТУ ЖЕ страницу:
    // pathname не меняется, а тост показать надо. Чтение cookie — микросекунды,
    // и только когда вкладка активна.
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") show();
    }, 800);
    const onFocus = () => show();
    window.addEventListener("focus", onFocus);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [pathname]);

  return null;
}
