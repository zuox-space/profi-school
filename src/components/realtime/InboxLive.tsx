"use client";

import { useEffect, useState } from "react";
import { useRealtimeEvent } from "@/components/realtime/useRealtimeEvent";
import { knownInboxCounts } from "@/lib/realtime/client";

/**
 * Индикатор непрочитанного: точка на колокольчике или цифра в нижнем меню.
 * Обновляется по SSE и синхронизируется с серверным значением после router.refresh.
 * Важно: при нуле не рисует НИЧЕГО — пустая красная «таблетка» выглядела как
 * «точка висит всегда» (регрессия обёртки в AppShell).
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
  // если клиент уже знает актуальное число (SSE), серверный пропс из кэша не используем
  const [value, setValue] = useState(() => knownInboxCounts()?.[kind] ?? initial);

  useEffect(() => {
    const known = knownInboxCounts();
    setValue(known ? known[kind] : initial);
  }, [initial, kind]);

  const apply = (next: number) => {
    if (next === value) return;
    setValue(next);
  };

  useRealtimeEvent("hello", (data) => apply(data[kind]));
  useRealtimeEvent("notifications.updated", (data) => apply(data[kind]));

  if (value <= 0) return null;

  if (variant === "dot") {
    return (
      <span
        className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white"
        aria-hidden
      />
    );
  }

  return (
    <span className="absolute -right-1.5 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-rose-600 px-1 pb-px text-[9px] font-bold leading-none text-white">
      {value > 9 ? "9+" : value}
    </span>
  );
}
