"use client";

import { useEffect, useState } from "react";
import { ImageCropper } from "@/components/ImageCropper";
import { createAwardAction } from "@/app/actions/admin";

/** Кнопка «Добавить награду» на маркетплейсе: форма в модальном окне. */
export function AwardCreateModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
        + Добавить награду
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Новая награда">
          <button type="button" aria-label="Закрыть" className="fixed inset-0 bg-brand-900/50" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-2xl rounded-xl2 bg-white p-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-base font-semibold text-brand-900">Новая награда</div>
                <p className="text-xs text-brand-500">Появится в маркетплейсе сразу после сохранения.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="tap px-1 text-lg leading-none text-brand-400 hover:text-brand-700" aria-label="Закрыть">
                ×
              </button>
            </div>

            <form action={createAwardAction} encType="multipart/form-data" className="mt-3 space-y-3" onSubmit={() => setOpen(false)}>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="label text-xs">Название</label>
                  <input name="title" required className="input py-1.5 text-[13px]" placeholder="Например: Пицца-пати для класса" />
                </div>
                <div className="sm:col-span-2">
                  <label className="label text-xs">Описание</label>
                  <input name="description" className="input py-1.5 text-[13px]" placeholder="Что получит ученик" />
                </div>
                <div>
                  <label className="label text-xs">Стоимость, КП</label>
                  <input name="price" type="number" min="1" required className="input py-1.5 text-[13px]" placeholder="250" />
                </div>
                <div>
                  <label className="label text-xs">Остаток</label>
                  <input name="stock" type="number" min="0" defaultValue={10} className="input py-1.5 text-[13px]" />
                </div>
                <div>
                  <label className="label text-xs">Партнёр</label>
                  <input name="partner" className="input py-1.5 text-[13px]" placeholder="Школа № 1298" />
                </div>
                <div>
                  <label className="label text-xs">Эмодзи (если нет фото)</label>
                  <input name="emoji" defaultValue="🎁" maxLength={4} className="input py-1.5 text-[13px]" />
                </div>
                <div className="sm:col-span-2">
                  <label className="label text-xs">Фото товара</label>
                  <ImageCropper name="image" />
                  <input name="imageUrl" className="input mt-1.5 py-1.5 text-[13px]" placeholder="или ссылка на фото https://…" />
                </div>
              </div>
              <div className="flex gap-2">
                <button className="btn btn-primary px-4 py-2">Опубликовать</button>
                <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost px-4 py-2">
                  Отмена
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
