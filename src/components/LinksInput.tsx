"use client";

import { useState } from "react";

type LinkRow = { title: string; url: string };

/**
 * Ссылки задания: у каждой — название и адрес, кнопка «+» добавляет новую,
 * «×» удаляет. Высота кнопок равна высоте полей.
 */
export function LinksInput({ defaultValue }: { defaultValue?: LinkRow[] }) {
  const [rows, setRows] = useState<LinkRow[]>(defaultValue && defaultValue.length > 0 ? defaultValue : [{ title: "", url: "" }]);

  const update = (i: number, patch: Partial<LinkRow>) =>
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const add = () => setRows((prev) => [...prev, { title: "", url: "" }]);
  const remove = (i: number) => setRows((prev) => (prev.length === 1 ? [{ title: "", url: "" }] : prev.filter((_, idx) => idx !== i)));

  return (
    <div className="space-y-2">
      <input type="hidden" name="linksJson" value={JSON.stringify(rows)} />
      {rows.map((row, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <input
            value={row.title}
            onChange={(e) => update(i, { title: e.target.value })}
            className="input h-9 w-40 shrink-0 px-2 py-1 text-[13px]"
            placeholder="Название"
            aria-label="Название ссылки"
          />
          <input
            value={row.url}
            onChange={(e) => update(i, { url: e.target.value })}
            type="url"
            className="input h-9 min-w-0 flex-1 px-2 py-1 text-[13px]"
            placeholder="https://…"
            aria-label="Адрес ссылки"
          />
          <button
            type="button"
            onClick={add}
            aria-label="Добавить ссылку"
            title="Добавить ссылку"
            className="btn btn-ghost h-9 w-9 shrink-0 px-0 text-base leading-none"
          >
            +
          </button>
          {rows.length > 1 && (
            <button
              type="button"
              onClick={() => remove(i)}
              aria-label="Удалить ссылку"
              title="Удалить ссылку"
              className="btn btn-ghost h-9 w-9 shrink-0 px-0 text-base leading-none text-rose-600"
            >
              ×
            </button>
          )}
        </div>
      ))}
      <p className="text-xs text-brand-400">Например: «Сценарий», «Видео-пример», «Документ с правилами».</p>
    </div>
  );
}
