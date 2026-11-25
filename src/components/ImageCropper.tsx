"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  /** Имя поля файла в FormData; компонент подменяет значение на обрезанный файл. */
  name: string;
};
const SIZE = 320;

/**
 * Инструмент кадрирования фото товара: зум и перетаскивание кадра,
 * результат — квадратный PNG, который уходит вместе с формой.
 */
export function ImageCropper({ name }: Props) {
  const [src, setSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [preview, setPreview] = useState<string | null>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fileRef = useRef<File | null>(null);

  useEffect(() => {
    return () => {
      if (src) URL.revokeObjectURL(src);
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [src, preview]);

  const onPick = (file: File | null) => {
    if (!file) return;
    fileRef.current = file;
    if (src) URL.revokeObjectURL(src);
    setSrc(URL.createObjectURL(file));
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setPreview(null);
  };

  const crop = async () => {
    const img = imgRef.current;
    if (!img || !src) return;

    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 800;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const side = Math.min(img.naturalWidth, img.naturalHeight) / zoom;
    const sx = img.naturalWidth / 2 - side / 2 - offset.x * (img.naturalWidth / SIZE);
    const sy = img.naturalHeight / 2 - side / 2 - offset.y * (img.naturalHeight / SIZE);
    ctx.drawImage(img, sx, sy, side, side, 0, 0, 800, 800);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), "image/png", 0.92));
    if (!blob) return;

    const file = new File([blob], "award.png", { type: "image/png" });
    if (inputRef.current) {
      const dt = new DataTransfer();
      dt.items.add(file);
      inputRef.current.files = dt.files;
    }
    setPreview(URL.createObjectURL(blob));
  };

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        name={name}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="input py-1.5 text-[13px] file:mr-2 file:rounded-md file:border-0 file:bg-brand-100 file:px-2 file:py-1 file:text-xs"
        onChange={(e) => onPick(e.target.files?.[0] ?? null)}
      />

      {src && (
        <div className="rounded-xl border border-brand-100 p-2">
          <div
            className="relative mx-auto overflow-hidden rounded-lg bg-brand-50"
            style={{ width: SIZE, height: SIZE, touchAction: "none" }}
            onPointerDown={(e) => {
              drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
              (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              setOffset({ x: drag.current.ox + (e.clientX - drag.current.x), y: drag.current.oy + (e.clientY - drag.current.y) });
            }}
            onPointerUp={() => (drag.current = null)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imgRef}
              src={src}
              alt="Кадрирование"
              draggable={false}
              className="absolute left-1/2 top-1/2 max-w-none select-none"
              style={{
                width: SIZE * zoom,
                height: SIZE * zoom,
                objectFit: "contain",
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
              }}
            />
            <div className="pointer-events-none absolute inset-0 rounded-lg ring-2 ring-white/70" />
          </div>

          <div className="mt-2 flex items-center gap-2">
            <span className="text-xs text-brand-500">Масштаб</span>
            <input
              type="range"
              min="1"
              max="3"
              step="0.01"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="h-1.5 flex-1 accent-brand-700"
            />
            <button type="button" className="btn btn-ghost px-2.5 py-1 text-xs" onClick={crop}>
              Кадрировать
            </button>
          </div>
          <p className="mt-1 text-xs text-brand-400">Перетащите фото мышью и настройте масштаб, затем нажмите «Кадрировать».</p>
          {preview && (
            <div className="mt-2 flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="Результат" className="h-12 w-12 rounded-lg object-cover" />
              <span className="text-xs text-brand-500">Готово — фото уйдёт вместе с наградой.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
