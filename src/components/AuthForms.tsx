"use client";

import Link from "next/link";
import { useFormState, useFormStatus } from "react-dom";
import { useEffect, useState } from "react";
import type { AuthState } from "@/app/actions/auth";

function Submit({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary w-full py-3" disabled={pending}>
      {pending ? pendingLabel : label}
    </button>
  );
}

export function LoginForm({ action, notice }: { action: (s: AuthState, f: FormData) => Promise<AuthState>; notice?: string }) {
  const [state, formAction] = useFormState(action, {});
  return (
    <form action={formAction} className="space-y-4">
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}
      {state.error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {state.error}
        </div>
      )}
      <div>
        <label className="label" htmlFor="email">
          Школьная почта
        </label>
        <input id="email" name="email" type="text" autoComplete="username" required className="input" placeholder="ivanov@sch1298.ru или admin" />
      </div>
      <div>
        <label className="label" htmlFor="password">
          Пароль
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="input" placeholder="••••••••" />
      </div>
      <Submit label="Войти" pendingLabel="Входим…" />
    </form>
  );
}

export function RegisterForm({ action }: { action: (s: AuthState, f: FormData) => Promise<AuthState> }) {
  const [state, formAction] = useFormState(action, {});
  const [maxId, setMaxId] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  // расхождение показываем только когда во втором поле уже что-то введено
  const passwordMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  // Внутри MAX подставляем id пользователя скрыто: сам он его не вводит,
  // привязку при необходимости правит администратор.
  useEffect(() => {
    const wa = (window as unknown as { WebApp?: { initDataUnsafe?: { user?: { id?: number } } } }).WebApp;
    const id = wa?.initDataUnsafe?.user?.id;
    if (id) setMaxId(String(id));
  }, []);

  return (
    <form
      action={formAction}
      className="space-y-4"
      onSubmit={(event) => {
        if (password !== confirmPassword) {
          event.preventDefault();
          document.getElementById("confirmPassword")?.focus();
        }
      }}
    >
      {maxId && <input type="hidden" name="maxId" value={maxId} />}

      {state.error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {state.error}
        </div>
      )}

      <div>
        <label className="label" htmlFor="fullName">
          Фамилия и имя
        </label>
        <input id="fullName" name="fullName" required className="input" placeholder="Иванов Иван" />
      </div>

      <div>
        <label className="label" htmlFor="className">
          Класс
        </label>
        <input
          id="className"
          name="className"
          className="input"
          placeholder="10А"
          inputMode="text"
          autoCapitalize="characters"
          pattern="\s*(1[0-1]|[1-9])\s*[А-Яа-яЁё]\s*"
          title="Число от 1 до 11 и буква, например 10А"
        />
        <p className="mt-1 text-xs text-brand-400">Формат: число и буква без пробела — 5А, 8Б, 10А</p>
      </div>

      <div>
        <label className="label" htmlFor="email">
          Школьная почта
        </label>
        <input id="email" name="email" type="text" autoComplete="username" required className="input" placeholder="ivanov@sch1298.ru или admin" />
      </div>
      <div>
        <label className="label" htmlFor="password">
          Пароль
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={6}
          className="input"
          placeholder="не короче 6 символов"
          aria-invalid={passwordMismatch || undefined}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>

      <div>
        <label className="label" htmlFor="confirmPassword">
          Повторите пароль
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={6}
          className={`input ${passwordMismatch ? "border-rose-400 focus:border-rose-400 focus:ring-rose-100" : ""}`}
          placeholder="ещё раз тот же пароль"
          aria-invalid={passwordMismatch || undefined}
          aria-describedby={passwordMismatch ? "passwordMismatch" : undefined}
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
        />
        {passwordMismatch && (
          <p id="passwordMismatch" role="alert" className="mt-1 text-xs font-medium text-rose-600">
            Пароли не совпадают
          </p>
        )}
      </div>


      <p className="rounded-xl bg-brand-50 px-4 py-3 text-xs leading-relaxed text-brand-600">
        После регистрации заявка попадёт куратору или администратору школы. Он проверит, что вы учитесь
        в школе № 1298, и подтвердит аккаунт. До подтверждения вход закрыт — так в системе
        не появляются посторонние аккаунты. Сотрудников добавляет администратор, отдельной регистрации для них нет.
      </p>

      <Submit label="Отправить заявку" pendingLabel="Отправляем…" />
      <p className="text-center text-sm text-brand-500">
        Уже есть аккаунт?{" "}
        <Link href="/login" className="font-semibold text-brand-700 hover:underline">
          Войти
        </Link>
      </p>
    </form>
  );
}
