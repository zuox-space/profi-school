"use client";

import { useEffect, useState } from "react";
import { useRealtimeEvent } from "@/components/realtime/useRealtimeEvent";

/**
 * Счётчик новых заявок/откликов в меню.
 * Значение приходит в самом событии — перерисовываем цифру без запроса на сервер.
 */
export function NavBadgeLive({
  kind,
  initial,
  className = "rounded-full bg-accent-500 px-1.5 text-xs font-bold text-white",
}: {
  kind: "pendingUsers" | "pendingVerification";
  initial: number;
  className?: string;
}) {
  const [value, setValue] = useState(initial);

  // сервер прислал новое значение (router.refresh) — подхватываем его,
  // иначе цифра в хедере расходится с данными страницы
  useEffect(() => {
    setValue(initial);
  }, [initial]);

  const apply = (next: number) => {
    if (next === value) return;
    setValue(next);
  };

  useRealtimeEvent("hello", (data) => apply(data[kind]));
  useRealtimeEvent("nav.counts", (data) => apply(data[kind]));

  if (value <= 0) return null;

  return <span className={className}>{value > 9 ? "9+" : value}</span>;
}
