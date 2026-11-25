"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { FLASH_ERROR, FLASH_OK } from "@/lib/flash";

/**
 * Показывает ok/error из адреса всплывающим уведомлением и сразу убирает
 * параметры из строки браузера — никаких сообщений в URL.
 */
export function FlashToasts() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const shown = useRef<string>("");

  useEffect(() => {
    const ok = searchParams.get("ok");
    const error = searchParams.get("error");
    if (!ok && !error) return;

    const key = `${pathname}|${ok || ""}|${error || ""}`;
    if (shown.current === key) return;
    shown.current = key;

    if (error) toast.error(FLASH_ERROR[error] || "Не удалось выполнить действие.");
    else if (ok) toast.success(FLASH_OK[ok] || "Готово.");

    const params = new URLSearchParams(searchParams.toString());
    params.delete("ok");
    params.delete("error");
    const next = params.toString();
    router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
  }, [pathname, router, searchParams]);

  return null;
}
