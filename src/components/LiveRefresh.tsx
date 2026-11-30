"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Лёгкий realtime без WebSocket: пока вкладка активна, страница периодически
 * перезапрашивает серверные данные (новые сообщения чата, статусы заданий).
 * Когда вкладка скрыта — не тратим запросы.
 */
export function LiveRefresh({ intervalMs = 20000 }: { intervalMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const tick = () => {
      // не дёргаем страницу, когда вкладка скрыта или пользователь прокручивает/печатает
      if (document.visibilityState !== "visible") return;
      const active = document.activeElement;
      const typing = active instanceof HTMLElement && /input|textarea|select/i.test(active.tagName);
      if (typing) return;
      router.refresh();
    };
    const id = window.setInterval(tick, intervalMs);
    return () => window.clearInterval(id);
  }, [router, intervalMs]);

  return null;
}
