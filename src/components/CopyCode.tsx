"use client";

import { useState } from "react";

/** Код получения: нажатие копирует его в буфер (удобно показать куратору). */
export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        } catch {
          setCopied(false);
        }
      }}
      aria-label={`Скопировать код ${code}`}
      className="inline-flex items-center gap-1.5 rounded-lg bg-brand-900 px-2.5 py-1.5 font-mono text-[13px] font-bold tracking-widest text-white transition hover:bg-brand-800"
    >
      {code}
      <span className={`text-[10px] font-semibold uppercase tracking-normal ${copied ? "text-accent-300" : "text-white/50"}`}>
        {copied ? "скопировано" : "копировать"}
      </span>
    </button>
  );
}
