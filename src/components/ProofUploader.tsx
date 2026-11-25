"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  applicationId: string;
  proofUrl: string | null;
  required: boolean;
  submitted: boolean;
  submitAction: (formData: FormData) => void;
};

/**
 * Подтверждение выполнения: выбираем фото и сразу отправляем на проверку —
 * отдельного «сохранить» нет. После отправки менять фото нельзя.
 */
export function ProofUploader({ applicationId, proofUrl, required, submitted, submitAction }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const hasPhoto = Boolean(file) || Boolean(proofUrl);
  const canSubmit = submitted ? false : hasPhoto || !required;

  // уже отправлено на проверку — только смотрим, менять нельзя
  if (submitted) {
    return (
      <div className="mt-3 rounded-xl border border-brand-100 bg-brand-50/50 p-2.5">
        <div className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
          Отправлено на проверку — куратор подтвердит выполнение и начислит КП.
        </div>
        {proofUrl && (
          <a href={proofUrl} target="_blank" rel="noreferrer noopener" className="mt-2 block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={proofUrl} alt="Фото подтверждения" className="max-h-40 w-auto rounded-lg border border-brand-100 object-contain" />
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-brand-100 bg-brand-50/50 p-2.5">
      <div className="text-[12px] font-semibold text-brand-900">
        {required ? "Фото обязательно для зачёта" : "Фото подтверждения (необязательно)"}
      </div>

      <form action={submitAction} className="mt-2 space-y-2">
        <input type="hidden" name="applicationId" value={applicationId} />
        <input
          ref={inputRef}
          type="file"
          name="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => inputRef.current?.click()} className="btn btn-ghost h-8 shrink-0 px-2.5 text-[12px]">
            {hasPhoto ? "Другое фото" : "Выбрать фото"}
          </button>
          <div className="min-w-0 flex-1 truncate text-[11px] text-brand-500">
            {file ? file.name : proofUrl ? "" : "JPG или PNG, до 6 МБ"}
          </div>
        </div>

        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="max-h-40 w-auto rounded-lg border border-brand-100 object-contain" />
        )}

        <button disabled={!canSubmit} className="btn btn-accent w-full py-2 text-[13px] disabled:cursor-not-allowed disabled:opacity-50">
          Отправить на проверку
        </button>
        {!canSubmit && <p className="text-[11px] text-amber-700">Сначала выберите фото — без него отправить нельзя.</p>}
      </form>
    </div>
  );
}
