"use client";

import { useRef, type ReactNode } from "react";
import { useFormState, useFormStatus } from "react-dom";

export type ChatState = { error?: string; ok?: boolean };

function SendButton({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary shrink-0 px-3 py-1.5 text-[13px]" disabled={pending}>
      {pending ? "…" : children}
    </button>
  );
}

/**
 * Форма чата: после отправки поле очищается, чтобы сразу писать следующее.
 * Ошибки (лимит сообщений, пустой текст) показываются под полем — без ?error= в адресе.
 */
export function ChatForm({
  action,
  placeholder = "Сообщение…",
  hidden,
  children,
  compact = false,
  sticky = false,
}: {
  action: (prev: ChatState, formData: FormData) => Promise<ChatState>;
  placeholder?: string;
  hidden?: Record<string, string>;
  children?: ReactNode;
  compact?: boolean;
  /** на телефоне поле ввода остаётся над нижним меню, а не уезжает со страницей */
  sticky?: boolean;
}) {
  const formRef = useRef<HTMLFormElement | null>(null);
  const [state, formAction] = useFormState(action, {});

  return (
    <div
      className={
        (compact ? "" : "border-t border-brand-50 bg-white p-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] lg:pb-2.5") +
        (sticky ? " max-lg:sticky max-lg:bottom-[calc(52px+env(safe-area-inset-bottom))] max-lg:z-10 max-lg:rounded-t-xl max-lg:shadow-[0_-8px_20px_-16px_rgba(0,61,88,0.35)]" : "")
      }
    >
      <form
        ref={formRef}
        action={formAction}
        className="flex gap-2"
        onSubmit={() => {
          const input = formRef.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>("input[name='text'], textarea[name='text']");
          if (!input) return;
          const value = input.value;
          requestAnimationFrame(() => {
            if (input.value === value) input.value = "";
          });
        }}
      >
        {hidden &&
          Object.entries(hidden).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
        <input
          name="text"
          required
          autoComplete="off"
          className="input min-w-0 flex-1 py-1.5 text-[13px]"
          placeholder={placeholder}
        />
        {children}
        <SendButton>Отправить</SendButton>
      </form>

      {state?.error && (
        <div className="mt-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11.5px] text-rose-700" role="alert">
          {state.error}
        </div>
      )}
    </div>
  );
}
