"use client";

import { useEffect, useState } from "react";
import { ImageCropper } from "@/components/ImageCropper";
import { archiveAwardAction, restoreAwardAction, updateAwardAction } from "@/app/actions/admin";

type Award = {
  id: string;
  title: string;
  description: string | null;
  partner: string | null;
  emoji: string;
  imageUrl: string | null;
  price: number;
  previousPrice: number | null;
  stock: number;
  archivedAt?: string | null;
};

/** Карандаш «ред.» на карточке товара: открывает редактирование в модальном окне. */
export function AwardEditModal({ award }: { award: Award }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-lg bg-white/95 px-2 py-1 text-[11px] font-semibold text-brand-700 shadow-sm hover:bg-white"
        title="Редактировать награду"
      >
        <span aria-hidden>✏️</span> ред.
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={`Редактирование: ${award.title}`}>
          <button type="button" aria-label="Закрыть" className="fixed inset-0 bg-brand-900/50" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-2xl rounded-xl2 bg-white p-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-base font-semibold text-brand-900">Редактирование награды</div>
                <p className="truncate text-xs text-brand-500">{award.title}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="tap px-1 text-lg leading-none text-brand-400 hover:text-brand-700" aria-label="Закрыть">
                ×
              </button>
            </div>

            <form action={updateAwardAction} encType="multipart/form-data" className="mt-3 space-y-3">
              <input type="hidden" name="awardId" value={award.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="label text-xs">Название</label>
                  <input name="title" defaultValue={award.title} className="input py-1.5 text-[13px]" required />
                </div>
                <div className="sm:col-span-2">
                  <label className="label text-xs">Описание</label>
                  <input name="description" defaultValue={award.description || ""} className="input py-1.5 text-[13px]" />
                </div>
                <div>
                  <label className="label text-xs">Стоимость, КП</label>
                  <input name="price" type="number" min="1" defaultValue={award.price} className="input py-1.5 text-[13px]" />
                  {award.previousPrice && (
                    <p className="mt-1 text-xs text-brand-400">
                      было: <span className="line-through">{award.previousPrice}</span> КП
                    </p>
                  )}
                </div>
                <div>
                  <label className="label text-xs">Остаток</label>
                  <input name="stock" type="number" min="0" defaultValue={award.stock} className="input py-1.5 text-[13px]" />
                </div>
                <div>
                  <label className="label text-xs">Партнёр</label>
                  <input name="partner" defaultValue={award.partner || ""} className="input py-1.5 text-[13px]" />
                </div>
                <div>
                  <label className="label text-xs">Эмодзи (если нет фото)</label>
                  <input name="emoji" defaultValue={award.emoji} maxLength={4} className="input py-1.5 text-[13px]" />
                </div>
                <div className="sm:col-span-2">
                  <label className="label text-xs">Фото: ссылка или новое с кадрированием</label>
                  <input name="imageUrl" defaultValue={award.imageUrl || ""} className="input py-1.5 text-[13px]" placeholder="https://…" />
                  <div className="mt-2">
                    <ImageCropper name="image" />
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-primary px-4 py-2">Сохранить</button>
                <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost px-4 py-2">
                  Отмена
                </button>
              </div>
            </form>

            <div className="mt-3 border-t border-brand-100 pt-3">
              {award.archivedAt ? (
                <form action={restoreAwardAction} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="awardId" value={award.id} />
                  <span className="badge badge-amber">снят с продажи</span>
                  <button className="btn btn-ghost px-3 py-1.5 text-xs">Вернуть на витрину</button>
                </form>
              ) : (
                <form action={archiveAwardAction} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="awardId" value={award.id} />
                  <button className="btn btn-ghost px-3 py-1.5 text-xs text-rose-600">Снять с продажи</button>
                  <span className="text-xs text-brand-400">карточка уйдёт в архив, у кого награда уже есть — останется в «Моих наградах»</span>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
