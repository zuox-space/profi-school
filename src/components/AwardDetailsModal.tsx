"use client";

import { useState, type ReactNode } from "react";

type Award = {
  title: string;
  description: string | null;
  price: number;
  previousPrice?: number | null;
  partner: string | null;
  imageUrl: string | null;
  emoji: string;
  stock: number;
};

/** Клик по карточке товара открывает модалку с фото, названием и полным описанием. */
export function AwardDetailsModal({ award, children }: { award: Award; children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="block w-full text-left" aria-label={`Подробнее: ${award.title}`}>
        {children}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={award.title}>
          <button type="button" aria-label="Закрыть" className="absolute inset-0 bg-brand-900/60" onClick={() => setOpen(false)} />
          <div className="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl2 bg-white shadow-xl">
            <div className="relative shrink-0 bg-brand-50">
              {award.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={award.imageUrl} alt={award.title} loading="lazy" decoding="async" className="h-56 w-full object-cover" />
              ) : (
                <div className="flex h-56 w-full items-center justify-center text-6xl">{award.emoji}</div>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-lg text-brand-700 shadow"
                aria-label="Закрыть"
              >
                ×
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold leading-snug text-brand-900">{award.title}</h3>
                  <div className="mt-0.5 text-xs text-brand-400">{award.partner || "Школа № 1298"}</div>
                </div>
                <div className="shrink-0 whitespace-nowrap text-right">
                  <div className="flex items-baseline justify-end gap-1">
                    <span className="text-lg font-bold leading-none text-brand-900">{award.price}</span>
                    <span className="text-[11px] font-semibold text-brand-500">КП</span>
                  </div>
                  {award.previousPrice && award.previousPrice !== award.price && (
                    <div className="text-xs text-brand-400 line-through">{award.previousPrice} КП</div>
                  )}
                </div>
              </div>

              <p className="mt-3 whitespace-pre-line text-[13px] leading-relaxed text-brand-600">
                {award.description || "Описание появится позже."}
              </p>

              <div className="mt-3 rounded-xl bg-brand-50 px-3 py-2 text-[12px] text-brand-500">
                {award.stock > 0 ? `В наличии: ${award.stock} шт.` : "Награда закончилась"}
              </div>
            </div>

            <div className="shrink-0 border-t border-brand-50 p-3">
              <button type="button" className="btn btn-ghost w-full" onClick={() => setOpen(false)}>
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
