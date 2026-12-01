"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ApplicationStatus } from "@prisma/client";
import { applicationTone, STAFF_APPLICATION_LABEL } from "@/lib/tasks";

export type ActivityRow = {
  id: string;
  name: string;
  className: string | null;
  status: ApplicationStatus;
  /** когда ученик откликнулся */
  appliedAt: string;
  /** когда куратор согласовал или отклонил */
  decidedAt: string | null;
  /** когда задание зачтено */
  completedAt: string | null;
  /** когда отмечено невыполнение (штраф) */
  failedAt: string | null;
};

type SortKey = "name" | "status" | "applied" | "decided" | "result";
type SortDir = "asc" | "desc";
type Filter = "all" | "waiting" | "active" | "done" | "failed" | "refused";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Все" },
  { key: "waiting", label: "Откликнулись" },
  { key: "active", label: "Назначены" },
  { key: "done", label: "Выполнили" },
  { key: "failed", label: "Не выполнили" },
  { key: "refused", label: "Отказ / отзыв" },
];

const FILTER_MATCH: Record<Filter, (status: ApplicationStatus) => boolean> = {
  all: () => true,
  waiting: (s) => s === "PENDING",
  active: (s) => s === "APPROVED" || s === "SUBMITTED",
  done: (s) => s === "COMPLETED",
  failed: (s) => s === "NO_SHOW",
  refused: (s) => s === "REJECTED" || s === "WITHDRAWN",
};

const dateFmt = new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" });

function formatMoment(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return `${dateFmt.format(date)}, ${timeFmt.format(date)}`;
}

/** Итоговая дата по заявке: зачёт, штраф или решение об отказе. */
function resultMoment(row: ActivityRow): string | null {
  if (row.status === "COMPLETED") return row.completedAt ?? row.decidedAt;
  if (row.status === "NO_SHOW") return row.failedAt ?? row.decidedAt;
  if (row.status === "REJECTED" || row.status === "WITHDRAWN") return row.decidedAt;
  return null;
}

function resultLabel(row: ActivityRow): string {
  if (row.status === "COMPLETED") return "выполнено";
  if (row.status === "NO_SHOW") return "не выполнено";
  if (row.status === "REJECTED") return "отказ";
  if (row.status === "WITHDRAWN") return "отзыв";
  return "";
}

function timestamp(value: string | null): number {
  if (!value) return Number.NEGATIVE_INFINITY;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
}

/**
 * Таблица активности по заданию для администратора и куратора:
 * кто откликнулся, кого назначили, кто выполнил и кто не выполнил — с датами
 * отклика, решения и результата. Сортировка по любому столбцу и фильтры.
 */
export function TaskActivityTable({ rows }: { rows: ActivityRow[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("applied");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const counts = useMemo(() => {
    const base = { all: rows.length, waiting: 0, active: 0, done: 0, failed: 0, refused: 0 };
    for (const row of rows) {
      for (const key of ["waiting", "active", "done", "failed", "refused"] as const) {
        if (FILTER_MATCH[key](row.status)) base[key] += 1;
      }
    }
    return base;
  }, [rows]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = rows.filter((row) => {
      if (!FILTER_MATCH[filter](row.status)) return false;
      if (!needle) return true;
      const haystack = `${row.name} ${row.className ?? ""}`.toLowerCase();
      return haystack.includes(needle);
    });

    const sign = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortKey) {
        case "name":
          return sign * a.name.localeCompare(b.name, "ru");
        case "status":
          return sign * STAFF_APPLICATION_LABEL[a.status].localeCompare(STAFF_APPLICATION_LABEL[b.status], "ru");
        case "applied":
          return sign * (timestamp(a.appliedAt) - timestamp(b.appliedAt));
        case "decided":
          return sign * (timestamp(a.decidedAt) - timestamp(b.decidedAt));
        case "result":
          return sign * (timestamp(resultMoment(a)) - timestamp(resultMoment(b)));
        default:
          return 0;
      }
    });
  }, [rows, query, filter, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir(key === "name" || key === "status" ? "asc" : "desc");
    }
  };

  const header = (key: SortKey, label: string, className = "") => {
    const active = sortKey === key;
    return (
      <th className={`whitespace-nowrap px-3 py-2 text-left font-semibold ${className}`} aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : "none"}>
        <button
          type="button"
          onClick={() => toggleSort(key)}
          className={`inline-flex items-center gap-1 transition hover:text-brand-900 ${active ? "text-brand-900" : "text-brand-500"}`}
        >
          {label}
          <span className={`text-[10px] ${active ? "opacity-100" : "opacity-30"}`} aria-hidden>
            {active ? (sortDir === "asc" ? "▲" : "▼") : "⇅"}
          </span>
        </button>
      </th>
    );
  };

  return (
    <section className="card mt-5 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-50 px-4 py-3">
        <div>
          <div className="text-sm font-semibold text-brand-900">Активность по заданию</div>
          <div className="text-xs text-brand-400">Отклики, назначения и результаты с датами</div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="badge badge-gray">всего {counts.all}</span>
          <span className="badge badge-amber">ждут {counts.waiting}</span>
          <span className="badge badge-blue">назначены {counts.active}</span>
          <span className="badge badge-green">выполнили {counts.done}</span>
          <span className="badge badge-red">не выполнили {counts.failed}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Поиск по имени или классу"
          className="input h-9 w-full max-w-[240px] py-1 text-[13px]"
          aria-label="Поиск по активности"
        />
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((item) => {
            const active = filter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                className={`tap rounded-lg px-2.5 py-1 text-[12px] font-medium transition ${
                  active ? "bg-brand-700 text-white" : "text-brand-600 hover:bg-brand-50"
                }`}
                aria-pressed={active}
              >
                {item.label}
                <span className={`ml-1 ${active ? "text-brand-200" : "text-brand-400"}`}>{counts[item.key]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* телефон: карточки — без горизонтальной прокрутки */}
      <div className="divide-y divide-brand-50 border-t border-brand-50 md:hidden">
        {visible.length === 0 && (
          <div className="px-4 py-6 text-center text-[13px] text-brand-400">
            {rows.length === 0 ? "Пока никто не откликнулся." : "Ничего не найдено — измените фильтр или поиск."}
          </div>
        )}
        {visible.map((row) => {
          const moment = resultMoment(row);
          return (
            <Link key={row.id} href={`/applications/${row.id}`} className="tap block px-4 py-3 active:bg-brand-50/60">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-semibold text-brand-900">{row.name}</div>
                  <div className="text-[11px] text-brand-400">{row.className || "—"}</div>
                </div>
                <span className={`badge shrink-0 ${applicationTone(row.status)}`}>{STAFF_APPLICATION_LABEL[row.status]}</span>
              </div>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11.5px]">
                <dt className="text-brand-400">Отклик</dt>
                <dd className="text-right text-brand-700">{formatMoment(row.appliedAt)}</dd>
                <dt className="text-brand-400">Согласование</dt>
                <dd className="text-right text-brand-700">{formatMoment(row.decidedAt)}</dd>
                <dt className="text-brand-400">Результат</dt>
                <dd className="text-right text-brand-700">
                  {moment ? (
                    <>
                      {formatMoment(moment)}{" "}
                      <span className="text-brand-400">{resultLabel(row)}</span>
                    </>
                  ) : (
                    <span className="text-brand-300">—</span>
                  )}
                </dd>
              </dl>
            </Link>
          );
        })}
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-t border-brand-50 text-[12.5px]">
          <thead className="bg-brand-50/60 text-[11px] uppercase tracking-wide">
            <tr>
              {header("name", "Ученик")}
              {header("status", "Статус")}
              {header("applied", "Отклик")}
              {header("decided", "Согласование")}
              {header("result", "Выполнение / отказ")}
              <th className="px-3 py-2 text-right font-semibold text-brand-500">
                <span className="sr-only">Действия</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-50">
            {visible.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-[13px] text-brand-400">
                  {rows.length === 0 ? "Пока никто не откликнулся." : "Ничего не найдено — измените фильтр или поиск."}
                </td>
              </tr>
            )}
            {visible.map((row) => {
              const moment = resultMoment(row);
              return (
                <tr key={row.id} className="transition hover:bg-brand-50/40">
                  <td className="px-3 py-2">
                    <div className="font-semibold text-brand-900">{row.name}</div>
                    <div className="text-[11px] text-brand-400">{row.className || "—"}</div>
                  </td>
                  <td className="px-3 py-2">
                    <span className={`badge ${applicationTone(row.status)}`}>{STAFF_APPLICATION_LABEL[row.status]}</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-brand-600">{formatMoment(row.appliedAt)}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-brand-600">{formatMoment(row.decidedAt)}</td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {moment ? (
                      <span className="inline-flex items-center gap-1 text-brand-700">
                        {formatMoment(moment)}
                        <span className="text-[11px] text-brand-400">{resultLabel(row)}</span>
                      </span>
                    ) : (
                      <span className="text-brand-300">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Link href={`/applications/${row.id}`} className="tap text-xs font-semibold text-brand-600 hover:underline">
                      открыть
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
