"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";

export type ToastMessages = Record<string, { text: string; kind?: "ok" | "warn" | "error"; description?: string }>;

/**
 * Показывает уведомление по ?ok=/?error= один раз и сразу убирает параметр из URL.
 * Уведомления закрываются сами (sonner), поэтому после обновления страницы их нет.
 */
export function ToastFromQuery({ messages, duration = 4500 }: { messages: ToastMessages; duration?: number }) {
  const shown = useRef(false);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (shown.current) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("ok") || params.get("error");
    if (!code) return;

    shown.current = true;

    const msg = messages[code];
    const isError = params.has("error");

    if (msg) {
      const opts = { description: msg.description, duration };
      if (msg.kind === "warn") toast.warning(msg.text, opts);
      else if (msg.kind === "error" || isError) toast.error(msg.text, opts);
      else toast.success(msg.text, opts);
    }

    params.delete("ok");
    params.delete("error");
    const qs = params.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  }, [messages, duration, pathname, router]);

  return null;
}
