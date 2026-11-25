"use client";

import { useFormState, useFormStatus } from "react-dom";
import { useMemo, useState } from "react";
import Link from "next/link";
import type { DeedState } from "@/app/actions/deeds";
import { createDeedAction } from "@/app/actions/deeds";

type Category = { id: string; title: string; unitLabel: string; pointsPerUnit: number; icon: string; description: string | null };

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary" disabled={pending}>
      {pending ? "Отправляем…" : "Отправить на проверку"}
    </button>
  );
}

export function DeedForm({ categories }: { categories: Category[] }) {
  const [state, action] = useFormState<DeedState, FormData>(createDeedAction, {});
  const [categoryId, setCategoryId] = useState(categories[0]?.id || "");
  const [quantity, setQuantity] = useState("1");

  const category = useMemo(() => categories.find((c) => c.id === categoryId), [categories, categoryId]);
  const points = category ? Math.max(1, Math.round(category.pointsPerUnit * (Number(quantity) || 0))) : 0;
  const today = new Date().toISOString().slice(0, 10);

  if (state.ok) {
    return (
      <div className="card card-pad border-emerald-200 bg-emerald-50/60">
        <div className="text-lg font-semibold text-emerald-800">Дело отправлено на проверку ✓</div>
        <p className="mt-1 text-sm text-emerald-700">
          Куратор подтвердит его — курпоинты зачислятся автоматически, а статус появится в списке дел.
        </p>
        <div className="mt-4 flex gap-2">
          <Link href="/deeds" className="btn btn-primary">
            К списку дел
          </Link>
          <Link href="/dashboard" className="btn btn-ghost">
            В кабинет
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="card card-pad space-y-4" id="new">
      <div>
        <h2 className="text-lg font-semibold text-brand-900">Добавить доброе дело</h2>
        <p className="mt-1 text-sm text-brand-500">
          Заполните карточку — курпоинты начислятся после подтверждения куратором.
        </p>
      </div>

      {state.error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{state.error}</div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="title">
            Что вы сделали
          </label>
          <input id="title" name="title" required className="input" placeholder="Например: помог на школьном квесте для 5 классов" />
        </div>

        <div>
          <label className="label" htmlFor="categoryId">
            Категория
          </label>
          <select
            id="categoryId"
            name="categoryId"
            className="input"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          {category && (
            <p className="mt-1.5 text-xs text-brand-400">
              {category.icon} {category.description || `ставка: ${category.pointsPerUnit} КП за 1 ${category.unitLabel}`}
            </p>
          )}
        </div>

        <div>
          <label className="label" htmlFor="quantity">
            Количество ({category?.unitLabel || "единиц"})
          </label>
          <input
            id="quantity"
            name="quantity"
            type="number"
            min="0.5"
            max="24"
            step="0.5"
            className="input"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </div>

        <div>
          <label className="label" htmlFor="eventDate">
            Дата дела
          </label>
          <input id="eventDate" name="eventDate" type="date" className="input" defaultValue={today} max={today} />
        </div>

        <div className="flex items-end">
          <div className="w-full rounded-xl border border-accent-300/60 bg-accent-300/10 px-4 py-3">
            <div className="text-xs font-medium text-brand-500">Будет начислено</div>
            <div className="text-xl font-bold text-brand-900">
              {points} КП
              <span className="ml-2 text-xs font-normal text-brand-400">
                = {category?.pointsPerUnit} × {Number(quantity) || 0}
              </span>
            </div>
          </div>
        </div>

        <div className="sm:col-span-2">
          <label className="label" htmlFor="description">
            Подробности (необязательно)
          </label>
          <textarea
            id="description"
            name="description"
            className="input"
            placeholder="Где и когда проходило дело, кто может подтвердить"
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-brand-400">
          Не больше 3 дел одной категории в неделю и 5 дел одновременно на проверке.
        </p>
        <Submit />
      </div>
    </form>
  );
}
