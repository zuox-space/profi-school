"use client";

import { useState } from "react";
import { useRealtimeEvent } from "@/components/realtime/useRealtimeEvent";

/**
 * Точка/счётчик непрочитанного у колокольчика и в нижнем меню.
 * Обновляется по SSE сразу, как только пришло уведомление или сообщение поддержки.
 */
export function InboxLive({
  kind,
  initial,
  variant,
}: {
  kind: "notifications" | "support";
  initial: number;
  /** dot — точка на колокольчике в хедере, count — цифра в нижнем меню */
  variant: "dot" | "count";
}) {
  const [value, setValue] = useState(initial);

  const apply = (next: number) => {
    if (next === value) return;
    setValue(next);
  };

  useRealtimeEvent("hello", (data) => apply(data[kind]));
  useRealtimeEvent("notifications.updated", (data) => apply(data[kind]));

  if (value <= 0) return null;

  if (variant === "dot") {
    return <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white" aria-hidden />;
  }

  return (
    <span className="absolute right-1 top-0.5 rounded-full bg-rose-500 px-1 text-[9px] font-bold leading-4 text-white">
      {value > 9 ? "9+" : value}
    </span>
  );
}
