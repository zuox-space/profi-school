"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { subscribe, type RealtimeEvent } from "@/lib/realtime/client";

type EventName = Extract<RealtimeEvent, "application.updated" | "application.message" | "support.message" | "nav.counts">;

/**
 * Обновляет серверную часть страницы, когда приходит событие (замена polling).
 * Частые события склеиваются в один refresh. Если пользователь печатает —
 * обновление откладывается до потери фокуса, а не теряется.
 */
export function PageRealtime({ events = ["application.updated"] }: { events?: EventName[] }) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef(false);
  const key = events.join(",");

  useEffect(() => {
    const names = key.split(",") as EventName[];

    const flush = () => {
      if (timer.current) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        pending.current = false;
        router.refresh();
      }, 250);
    };

    const schedule = () => {
      const active = document.activeElement;
      if (active instanceof HTMLElement && /input|textarea|select/i.test(active.tagName)) {
        // не теряем событие: применим, как только пользователь закончит ввод
        pending.current = true;
        return;
      }
      flush();
    };

    const onBlur = () => {
      if (pending.current) flush();
    };

    const unsubscribers = names.map((name) => subscribe(name, schedule));
    document.addEventListener("focusout", onBlur);

    return () => {
      unsubscribers.forEach((off) => off());
      document.removeEventListener("focusout", onBlur);
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
    };
  }, [router, key]);

  return null;
}
