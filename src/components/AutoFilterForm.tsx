"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Форма фильтра без кнопки «Показать»: отправляется сама при изменении полей,
 * текст ищется с небольшой задержкой, чтобы не дёргать сервер на каждую букву.
 */
export function AutoFilterForm({ action, children, className = "" }: { action: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLFormElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const submit = (delay = 0) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => ref.current?.requestSubmit(), delay);
  };

  return (
    <form
      ref={ref}
      action={action}
      className={className}
      onChange={(e) => {
        const target = e.target as HTMLElement;
        if (target instanceof HTMLInputElement && target.type === "text") submit(350);
        else submit(0);
      }}
    >
      {children}
    </form>
  );
}
