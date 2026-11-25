"use client";

import { useState } from "react";

/** Выбор параллелей: «для всех» либо конкретные параллели 1–11. */
export function ParallelsInput({ name = "parallels", defaultValue }: { name?: string; defaultValue?: number[] }) {
  const initial = defaultValue && defaultValue.length > 0 ? defaultValue : [];
  const [all, setAll] = useState(initial.length === 0);
  const [selected, setSelected] = useState<number[]>(initial);

  const toggle = (n: number) =>
    setSelected((prev) => (prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n].sort((a, b) => a - b)));

  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={all ? "" : selected.join(",")} />
      <div className="flex flex-wrap gap-3 text-[13px] text-brand-600">
        <label className="flex items-center gap-1.5">
          <input type="radio" checked={all} onChange={() => setAll(true)} className="h-3.5 w-3.5" />
          Для всех классов
        </label>
        <label className="flex items-center gap-1.5">
          <input type="radio" checked={!all} onChange={() => setAll(false)} className="h-3.5 w-3.5" />
          Только для выбранных параллелей
        </label>
      </div>
      {!all && (
        <div className="flex flex-wrap gap-1.5">
          {Array.from({ length: 11 }, (_, i) => i + 1).map((n) => {
            const on = selected.includes(n);
            return (
              <button
                key={n}
                type="button"
                onClick={() => toggle(n)}
                className={`h-8 w-10 rounded-lg border text-[13px] font-medium transition ${
                  on ? "border-brand-700 bg-brand-700 text-white" : "border-brand-200 bg-white text-brand-600 hover:border-brand-400"
                }`}
              >
                {n}
              </button>
            );
          })}
        </div>
      )}
      <p className="text-xs text-brand-400">Ученик увидит задание, только если его параллель выбрана.</p>
    </div>
  );
}
