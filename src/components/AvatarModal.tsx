"use client";

import { useState, type ReactNode } from "react";
import { ImageCropper } from "@/components/ImageCropper";

/** Кнопка «Изменить фото» с модалкой: выбор файла, кадрирование, сохранение. */
export function AvatarModal({ action, name, children }: { action: (formData: FormData) => void; name: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="block shrink-0 cursor-pointer" aria-label="Изменить фото профиля">
        {children}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4" role="dialog" aria-modal="true" aria-label="Фото профиля">
          <button type="button" aria-label="Закрыть" className="fixed inset-0 bg-brand-900/60" onClick={() => setOpen(false)} />
          <div className="relative my-auto w-full max-w-md rounded-xl2 bg-white p-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-base font-semibold text-brand-900">Фото профиля</div>
                <p className="mt-0.5 text-xs text-brand-500">
                  Выберите картинку, подвигайте кадр и нажмите «Сохранить». Фото будет квадратным.
                </p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="tap px-1 text-lg leading-none text-brand-400 hover:text-brand-700" aria-label="Закрыть">
                ×
              </button>
            </div>

            <form action={action} className="mt-3 space-y-3" onSubmit={() => setOpen(false)}>
              <ImageCropper name={name} />
              <div className="flex gap-2">
                <button type="button" className="btn btn-ghost flex-1" onClick={() => setOpen(false)}>
                  Отмена
                </button>
                <button className="btn btn-primary flex-1">Сохранить</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
