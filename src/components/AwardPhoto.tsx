"use client";

import { useEffect, useState } from "react";

/** Фото товара: крупное превью, по клику открывается во весь экран. */
export function AwardPhoto({
  src,
  alt,
  fallback,
  className = "",
}: {
  src?: string | null;
  alt: string;
  fallback: string;
  className?: string;
}) {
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

  if (!src) {
    return <div className={`flex items-center justify-center bg-brand-50 text-4xl ${className}`}>{fallback}</div>;
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`group relative overflow-hidden bg-brand-50 ${className}`} aria-label={`Открыть фото: ${alt}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={alt}>
          <button type="button" aria-label="Закрыть" className="absolute inset-0 bg-brand-900/80" onClick={() => setOpen(false)} />
          <div className="relative max-h-full w-full max-w-3xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={alt} className="mx-auto max-h-[85vh] w-auto rounded-xl shadow-2xl" />
            <div className="mt-2 text-center text-sm text-white/80">{alt}</div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute -right-2 -top-2 flex h-9 w-9 items-center justify-center rounded-full bg-white text-lg text-brand-800 shadow-lg"
              aria-label="Закрыть фото"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </>
  );
}
