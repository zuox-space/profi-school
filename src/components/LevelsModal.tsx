"use client";

import { useState } from "react";
import { characterImage, pickLevelCharacter, type LevelCharacterRow } from "@/lib/characters";

type Level = { id?: string; name: string; icon: string; min: number; next: number | null };

/** Кнопка «Показать уровни» с матрицей уровней в модальном окне. */
export function LevelsModal({
  levels,
  current,
  className,
  characters = [],
}: {
  levels: Level[];
  current: string;
  className?: string | null;
  characters?: LevelCharacterRow[];
}) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-100 underline decoration-brand-300/60 underline-offset-2 hover:text-white"
      >
        Показать уровни
        <span aria-hidden>→</span>
      </button>

      {preview && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Персонаж">
          <button type="button" aria-label="Закрыть" className="absolute inset-0 bg-brand-900/70" onClick={() => setPreview(null)} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="" className="relative max-h-[80vh] w-auto rounded-xl2 bg-white/5 object-contain shadow-2xl" />
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Уровни">
          <button type="button" aria-label="Закрыть" className="absolute inset-0 bg-brand-900/60" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-md rounded-xl2 bg-white p-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-base font-semibold text-brand-900">Уровни участия</div>
                <p className="mt-0.5 text-xs text-brand-500">Уровень растёт от суммы заработанных КП за всё время.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="tap px-1 text-lg leading-none text-brand-400 hover:text-brand-700" aria-label="Закрыть">
                ×
              </button>
            </div>

            <ul className="mt-3 space-y-1.5">
              {levels.map((l, i) => {
                const isCurrent = l.name === current;
                const to = i + 1 < levels.length ? levels[i + 1].min : null;
                return (
                  <li
                    key={l.name}
                    className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                      isCurrent ? "border-accent-300 bg-accent-50" : "border-brand-100"
                    }`}
                  >
                    {i === 4 ? (
                      <span className="text-lg">👑</span>
                    ) : (pickLevelCharacter(characters, l.id, className) ?? characterImage(className, i)) ? (
                      <button
                        type="button"
                        onClick={() => setPreview((pickLevelCharacter(characters, l.id, className) ?? characterImage(className, i)) as string)}
                        className="shrink-0 rounded-lg p-0.5 transition hover:bg-brand-50"
                        aria-label="Показать персонажа"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={(pickLevelCharacter(characters, l.id, className) ?? characterImage(className, i)) as string}
                          alt=""
                          className="h-[62px] w-[62px] object-contain sm:h-[78px] sm:w-[78px]"
                        />
                      </button>
                    ) : (
                      <span className="text-lg">{l.icon}</span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-semibold text-brand-900">{l.name}</span>
                        {isCurrent && <span className="badge badge-green">вы здесь</span>}
                      </div>
                      <div className="text-[11px] text-brand-400">
                        {to ? `${l.min} – ${to} КП` : `от ${l.min} КП`}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <button type="button" className="btn btn-primary mt-4 w-full" onClick={() => setOpen(false)}>
              Понятно
            </button>
          </div>
        </div>
      )}
    </>
  );
}
