"use client";

import { useEffect, useState } from "react";
import { useRealtimeEvent } from "@/components/realtime/useRealtimeEvent";

/**
 * Баланс в хедере и на дашборде обновляется точечно: меняем только число,
 * без router.refresh() и без перезагрузки страницы.
 */
export function BalanceLive({
  initial,
  className,
  suffix,
}: {
  initial: number;
  className?: string;
  suffix?: string;
}) {
  const [value, setValue] = useState(initial);

  // сервер прислал новое значение (router.refresh) — подхватываем его,
  // иначе цифра в хедере расходится с данными страницы
  useEffect(() => {
    setValue(initial);
  }, [initial]);

  const apply = (next: number) => {
    if (next === value) return; // защита от лишних ре-рендеров
    setValue(next);
  };

  // snapshot после (пере)подключения — актуализируем цифру
  useRealtimeEvent("hello", (data) => apply(data.balance));
  useRealtimeEvent("balance.updated", (data) => apply(data.balance));

  return (
    <span className={className}>
      {value.toLocaleString("ru-RU")}
      {suffix ? <span className="ml-0.5">{suffix}</span> : null}
    </span>
  );
}
