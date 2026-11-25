"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Лёгкий realtime без WebSocket: пока вкладка активна, страница периодически
 * перезапрашивает серверные данные (новые сообщения чата, статусы заданий).
 * Когда вкладка скрыта — не тратим запросы.
 */
export function LiveRefresh({ intervalMs = 5000 }: { intervalMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const id = window.setInterval(tick, intervalMs);
    return () => window.clearInterval(id);
  }, [router, intervalMs]);

  return null;
}
