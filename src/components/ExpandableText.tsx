"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** Текст с обрезкой в 3 строки: кнопка «Показать ещё» появляется только если текст не влез. */
export function ExpandableText({ text, lines = 3 }: { text: string; lines?: number }) {
  const [open, setOpen] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const ref = useRef<HTMLParagraphElement | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || open) return;
    setOverflowing(el.scrollHeight - el.clientHeight > 4);
  }, [text, open]);

  useEffect(() => {
    const onResize = () => {
      const el = ref.current;
      if (el && !open) setOverflowing(el.scrollHeight - el.clientHeight > 4);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open]);

  return (
    <div>
      <p
        ref={ref}
        className={`whitespace-pre-line text-[13px] leading-relaxed text-brand-700 ${open ? "" : "line-clamp-3"}`}
        style={open ? undefined : { WebkitLineClamp: lines }}
      >
        {text}
      </p>
      {(overflowing || open) && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="mt-1 text-[12px] font-semibold text-brand-700 underline decoration-brand-300 underline-offset-2 hover:decoration-brand-600"
        >
          {open ? "Свернуть" : "Показать ещё"}
        </button>
      )}
    </div>
  );
}
