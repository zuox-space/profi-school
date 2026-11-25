"use client";

import { useEffect, useState } from "react";

type FlashProps = {
  /** Карта: код из ?ok=/?error= → текст уведомления */
  messages: Record<string, { text: string; kind: "ok" | "warn" | "error" }>;
  /** Автоскрытие, мс (0 — не скрывать) */
  timeout?: number;
};

/**
 * Уведомление о результате действия.
 * Читает ?ok=/?error= один раз, сразу очищает адресную строку,
 * поэтому после обновления страницы сообщение не появляется снова.
 */
export function Flash({ messages, timeout = 7000 }: FlashProps) {
  const [current, setCurrent] = useState<{ text: string; kind: "ok" | "warn" | "error" } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("ok") || params.get("error");
    if (!code) return;

    const msg = messages[code];
    window.history.replaceState(null, "", window.location.pathname);
    if (!msg) return;

    setCurrent(msg);
    if (timeout > 0) {
      const t = setTimeout(() => setCurrent(null), timeout);
      return () => clearTimeout(t);
    }
  }, [messages, timeout]);

  if (!current) return null;

  const tone =
    current.kind === "ok"
      ? "border-accent-200 bg-accent-50 text-accent-900"
      : current.kind === "warn"
        ? "border-amber-200 bg-amber-50 text-amber-900"
        : "border-rose-200 bg-rose-50 text-rose-900";

  return (
    <div className={`mb-3 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-[13px] ${tone}`} role="status">
      <span className="min-w-0 flex-1">{current.text}</span>
      <button type="button" onClick={() => setCurrent(null)} className="tap px-1 text-base leading-none opacity-60 hover:opacity-100" aria-label="Скрыть уведомление">
        ×
      </button>
    </div>
  );
}
