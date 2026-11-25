"use client";

import { useState } from "react";

/** Знак «?» в углу задания: памятка, как получить курпоинты. */
export function HelpModal({ points }: { points: number }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Как получить курпоинты"
        className="absolute right-2.5 top-2.5 z-20 flex h-6 w-6 items-center justify-center rounded-full bg-white/15 text-[11px] font-bold leading-none text-white ring-1 ring-white/25 transition hover:bg-white/30 active:scale-95"
      >
        ?
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Как получить курпоинты">
          <button type="button" aria-label="Закрыть" className="absolute inset-0 bg-brand-900/60" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-md rounded-xl2 bg-white p-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-base font-semibold text-brand-900">Как получить курпоинты</div>
                <p className="mt-0.5 text-xs text-brand-500">Четыре шага от отклика до начисления на баланс.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="tap px-1 text-lg leading-none text-brand-400 hover:text-brand-700" aria-label="Закрыть">
                ×
              </button>
            </div>

            <ol className="mt-3 space-y-2 text-[13px] leading-relaxed text-brand-600">
              <li>1. Откликнитесь на задание и задайте вопрос, если нужно.</li>
              <li>2. Дождитесь подтверждения — статус станет «Вы назначены».</li>
              <li>3. Выполните задание в указанную дату.</li>
              <li>4. Администратор засчитает выполнение — КП придут на баланс.</li>
            </ol>

            <div className="mt-3 rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-500">
              За это задание начисляется фиксированная сумма — {points} КП.
            </div>

            <button type="button" className="btn btn-primary mt-4 w-full" onClick={() => setOpen(false)}>
              Понятно
            </button>
          </div>
        </div>
      )}
    </>
  );
}
