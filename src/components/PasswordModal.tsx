"use client";

import { useEffect, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import type { AuthState } from "@/app/actions/auth";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary w-full" disabled={pending}>
      {pending ? "Меняем…" : "Сменить пароль"}
    </button>
  );
}

/**
 * Смена пароля в модальном окне: кнопка открывает диалог,
 * форма отправляется тем же server action.
 */
export function PasswordModal({
  action,
  requiresChange = false,
}: {
  action: (s: AuthState, f: FormData) => Promise<AuthState>;
  requiresChange?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useFormState(action, {});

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

  useEffect(() => {
    if (state.ok) setOpen(false);
  }, [state.ok]);

  return (
    <>
      <button type="button" className={requiresChange ? "btn btn-accent" : "btn btn-ghost"} onClick={() => setOpen(true)}>
        {requiresChange ? "Сменить разовый пароль" : "Сменить пароль"}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4" role="dialog" aria-modal="true" aria-label="Смена пароля">
          <button type="button" aria-label="Закрыть" className="absolute inset-0 bg-brand-900/50" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-md rounded-xl2 bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-base font-semibold text-brand-900">Смена пароля</div>
                <p className="mt-0.5 text-xs text-brand-500">Пароль — от 6 символов. После смены разовый пароль перестаёт действовать.</p>
              </div>
              <button type="button" className="tap px-1 text-lg leading-none text-brand-400 hover:text-brand-700" onClick={() => setOpen(false)}>
                ×
              </button>
            </div>

            <form action={formAction} className="mt-4 space-y-3">
              {state.error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] text-rose-800">{state.error}</div>
              )}
              <div>
                <label className="label" htmlFor="current">
                  Текущий пароль
                </label>
                <input id="current" name="current" type="password" required className="input" autoComplete="current-password" />
              </div>
              <div>
                <label className="label" htmlFor="next">
                  Новый пароль
                </label>
                <input id="next" name="next" type="password" required minLength={6} className="input" autoComplete="new-password" />
              </div>
              <div>
                <label className="label" htmlFor="repeat">
                  Повторите новый пароль
                </label>
                <input id="repeat" name="repeat" type="password" required minLength={6} className="input" autoComplete="new-password" />
              </div>
              <Submit />
            </form>
          </div>
        </div>
      )}
    </>
  );
}
