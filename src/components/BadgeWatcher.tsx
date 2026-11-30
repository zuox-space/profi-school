"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Счётчики в меню обновляются сами, без перехода по разделу:
 * раз в 30 секунд спрашиваем сервер и делаем router.refresh(), если цифры изменились.
 */
export function BadgeWatcher({
  pendingUsers,
  pendingVerification,
  intervalMs = 30000,
}: {
  pendingUsers: number;
  pendingVerification: number;
  intervalMs?: number;
}) {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/nav/counts", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { pendingUsers?: number; pendingVerification?: number };
        if (cancelled) return;
        const changed =
          (data.pendingUsers ?? 0) !== pendingUsers || (data.pendingVerification ?? 0) !== pendingVerification;
        if (changed) router.refresh();
      } catch {
        // сеть недоступна — просто попробуем в следующий раз
      }
    };

    const id = window.setInterval(check, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, pendingUsers, pendingVerification, intervalMs]);

  return null;
}
