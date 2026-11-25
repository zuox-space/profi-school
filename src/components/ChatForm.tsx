"use client";

import { useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

function SendButton({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary shrink-0 px-3 py-1.5 text-[13px]" disabled={pending}>
      {pending ? "…" : children}
    </button>
  );
}

/**
 * Форма чата: после отправки поле ввода очищается,
 * чтобы можно было сразу писать следующее сообщение.
 */
export function ChatForm({
  action,
  placeholder = "Сообщение…",
  hidden,
  children,
  compact = false,
}: {
  action: (formData: FormData) => void | Promise<void>;
  placeholder?: string;
  hidden?: Record<string, string>;
  children?: ReactNode;
  compact?: boolean;
}) {
  const formRef = useRef<HTMLFormElement | null>(null);

  return (
    <form
      ref={formRef}
      action={action}
      className={compact ? "flex gap-2" : "flex gap-2 border-t border-brand-50 bg-white p-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] lg:pb-2.5"}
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
  );
}
