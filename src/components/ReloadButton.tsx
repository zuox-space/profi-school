"use client";

export function ReloadButton() {
  return (
    <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
      Повторить
    </button>
  );
}
