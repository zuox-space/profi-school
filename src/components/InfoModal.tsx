"use client";

import { useState, type ReactNode } from "react";

/** Кнопка-«i» с пояснением в модальном окне. */
export function InfoModal({ title, children, label = "Как считается рейтинг" }: { title: string; children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={label}
        title={label}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-brand-300 text-[11px] font-bold text-brand-600 hover:bg-brand-50"
      >
        i
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
          <button type="button" aria-label="Закрыть" className="absolute inset-0 bg-brand-900/50" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-md rounded-xl2 bg-white p-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="text-base font-semibold text-brand-900">{title}</div>
              <button type="button" onClick={() => setOpen(false)} className="tap px-1 text-lg leading-none text-brand-400 hover:text-brand-700" aria-label="Закрыть">
                ×
              </button>
            </div>
            <div className="mt-2 text-[13px] leading-relaxed text-brand-600">{children}</div>
            <button type="button" className="btn btn-primary mt-4 px-4 py-2" onClick={() => setOpen(false)}>
              Понятно
            </button>
          </div>
        </div>
      )}
    </>
  );
}
