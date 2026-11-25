"use client";

import { useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

/** Кнопка отправки формы с подтверждающим окном «Вы уверены?». */
export function ConfirmSubmit({
  children,
  title,
  text,
  note,
  confirmLabel = "Подтвердить",
  cancelLabel = "Отмена",
  className = "btn btn-accent",
}: {
  children: ReactNode;
  title: string;
  text: string;
  note?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} ref={btnRef}>
        {children}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
          <button type="button" aria-label="Закрыть" className="absolute inset-0 bg-brand-900/50" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-md rounded-xl2 bg-white p-4 shadow-xl">
            <div className="text-base font-semibold text-brand-900">{title}</div>
            <p className="mt-1 text-[13px] leading-relaxed text-brand-600">{text}</p>
            {note && <div className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">{note}</div>}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-primary px-4 py-2"
                onClick={() => {
                  setOpen(false);
                  btnRef.current?.closest("form")?.requestSubmit();
                }}
              >
                {confirmLabel}
              </button>
              <button type="button" className="btn btn-ghost px-4 py-2" onClick={() => setOpen(false)}>
                {cancelLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function PendingButton({ children, className = "btn btn-primary" }: { children: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? "Отправляем…" : children}
    </button>
  );
}
