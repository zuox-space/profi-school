"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { subscribe, type RealtimeEvent } from "@/lib/realtime/client";

type EventName = Extract<RealtimeEvent, "application.updated" | "support.message" | "nav.counts">;

/**
 * Обновляет серверную часть страницы, когда приходит событие (замена polling).
 * Склеивает частые события в один refresh и не срабатывает, пока пользователь печатает.
 */
export function PageRealtime({ events = ["application.updated"] }: { events?: EventName[] }) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const key = events.join(",");

  useEffect(() => {
    const names = key.split(",") as EventName[];

    const schedule = () => {
      const active = document.activeElement;
      if (active instanceof HTMLElement && /input|textarea|select/i.test(active.tagName)) return;
      if (timer.current) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        router.refresh();
      }, 250);
    };

    const unsubscribers = names.map((name) => subscribe(name, schedule));

    return () => {
      unsubscribers.forEach((off) => off());
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
    };
  }, [router, key]);

  return null;
}
