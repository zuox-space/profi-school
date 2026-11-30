"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export type TaskFilterState = {
  q: string;
  cat: string;
  status: string;
  from: string;
  to: string;
  cs: string;
  ce: string;
};

const FILTER_KEYS: (keyof TaskFilterState)[] = ["cat", "status", "from", "to", "cs", "ce"];

const STATUSES = [
  { value: "", label: "Все" },
  { value: "OPEN", label: "Набор открыт" },
  { value: "CLOSED", label: "Набор закрыт" },
];

/** Компактный фильтр заданий: поиск, чипы категорий и сворачиваемая панель с датами. */
export function TaskFilters({
  categories,
  isManager,
  total,
  initial,
}: {
  categories: { id: string; title: string; icon: string | null }[];
  isManager: boolean;
  total: number;
  initial: TaskFilterState;
}) {
  const router = useRouter();
  const [state, setState] = useState<TaskFilterState>(initial);
  const [query, setQuery] = useState(initial.q);
  const [open, setOpen] = useState(() => Boolean(initial.from || initial.to || initial.cs || initial.ce || initial.status));
  const [pending, startTransition] = useTransition();

  const apply = (next: Partial<TaskFilterState>) => {
    const merged = { ...state, ...next };
    setState(merged);
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(merged)) {
      if (value) params.set(key, String(value));
    }
    startTransition(() => {
      router.push(params.toString() ? `/tasks?${params.toString()}` : "/tasks", { scroll: false });
    });
  };

  const pendingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const applyDebounced = (patch: Partial<TaskFilterState>) => {
    if (pendingTimer.current) clearTimeout(pendingTimer.current);
    pendingTimer.current = setTimeout(() => apply(patch), 350);
  };

  const activeCount = FILTER_KEYS.filter((key) => state[key]).length;
  const hasFilters = activeCount > 0 || Boolean(state.q);

  const reset = () => {
    setQuery("");
    setState({ q: "", cat: "", status: "", from: "", to: "", cs: "", ce: "" });
    startTransition(() => router.push("/tasks", { scroll: false }));
  };

  return (
    <div className={`mb-3 ${pending ? "opacity-70" : ""}`}>
      {/* поиск + кнопка фильтров */}
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          apply({ q: query.trim() });
        }}
      >
        <div className="relative min-w-0 flex-1">
          <input
            name="q"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Поиск по заданиям"
            className="input h-9 w-full pl-8 text-[13px]"
            placeholder="Поиск: квест, субботник…"
          />
          <svg
            className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-300"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          {query && (
            <button
              type="button"
              aria-label="Очистить поиск"
              className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-brand-400 hover:bg-brand-50"
              onClick={() => {
                setQuery("");
                apply({ q: "" });
              }}
            >
              ×
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className={`tap flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] font-semibold transition ${
            activeCount > 0
              ? "border-brand-700 bg-brand-700 text-white"
              : "border-brand-200 bg-white text-brand-700 hover:bg-brand-50"
          }`}
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M4 6h16M7 12h10M10 18h4" strokeLinecap="round" />
          </svg>
          Фильтры
          {activeCount > 0 && <span className="rounded-full bg-white/25 px-1.5 text-[11px] font-bold">{activeCount}</span>}
        </button>

        {hasFilters && (
          <button type="button" onClick={reset} className="tap shrink-0 text-[12px] font-semibold text-brand-500 hover:underline">
            сбросить
          </button>
        )}
      </form>

      {/* категории — всегда на виду, прокручиваются по горизонтали */}
      <div className="scroll-hidden -mx-4 mt-2 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:px-0">
        <button
          type="button"
          onClick={() => apply({ cat: "" })}
          className={`shrink-0 rounded-full border px-2.5 py-1 text-[12px] font-medium transition ${
            state.cat === "" ? "border-brand-700 bg-brand-50 text-brand-800" : "border-brand-100 text-brand-600 hover:bg-brand-50"
          }`}
        >
          Все
        </button>
        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            onClick={() => apply({ cat: category.id })}
            className={`shrink-0 rounded-full border px-2.5 py-1 text-[12px] font-medium transition ${
              state.cat === category.id
                ? "border-brand-700 bg-brand-50 text-brand-800"
                : "border-brand-100 text-brand-600 hover:bg-brand-50"
            }`}
          >
            {category.icon ? `${category.icon} ` : ""}
            {category.title}
          </button>
        ))}
      </div>

      {/* панель с датами и статусом */}
      {open && (
        <div className="mt-2 space-y-2.5 rounded-xl border border-brand-100 bg-brand-50/40 p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] uppercase tracking-wide text-brand-400">Статус</span>
            {[...STATUSES, ...(isManager ? [{ value: "CANCELLED", label: "Отменено" }] : [])].map((item) => (
              <button
                key={item.value || "all"}
                type="button"
                onClick={() => apply({ status: item.value })}
                className={`rounded-full border px-2.5 py-1 text-[12px] font-medium transition ${
                  state.status === item.value && item.value !== ""
                    ? "border-brand-700 bg-brand-700 text-white"
                    : "border-brand-200 bg-white text-brand-600 hover:bg-brand-50"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <label className="block">
              <span className="text-[11px] text-brand-400">Дата с</span>
              <input
                type="date"
                value={state.from}
                onChange={(event) => applyDebounced({ from: event.target.value })}
                aria-label="Дата проведения с"
                className="input h-8 w-full px-2 text-[12px]"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-brand-400">по</span>
              <input
                type="date"
                value={state.to}
                onChange={(event) => applyDebounced({ to: event.target.value })}
                aria-label="Дата проведения по"
                className="input h-8 w-full px-2 text-[12px]"
              />
            </label>
            {isManager && (
              <>
                <label className="block">
                  <span className="text-[11px] text-brand-400">Создано с</span>
                  <input
                    type="date"
                    value={state.cs}
                    onChange={(event) => applyDebounced({ cs: event.target.value })}
                    aria-label="Задание создано с"
                    className="input h-8 w-full px-2 text-[12px]"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-brand-400">Создано по</span>
                  <input
                    type="date"
                    value={state.ce}
                    onChange={(event) => applyDebounced({ ce: event.target.value })}
                    aria-label="Задание создано по"
                    className="input h-8 w-full px-2 text-[12px]"
                  />
                </label>
              </>
            )}
          </div>
        </div>
      )}

      <div className="mt-1.5 text-[11px] text-brand-400">заданий: {total}</div>
    </div>
  );
}
