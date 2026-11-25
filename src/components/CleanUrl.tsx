"use client";

import { useEffect } from "react";

/**
 * Убирает служебные параметры (?ok=…, ?error=…) из адресной строки,
 * не перерисовывая страницу: уведомление остаётся видимым,
 * но при обновлении или переходе его уже не будет.
 */
export function CleanUrl() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (!params.has("ok") && !params.has("error")) return;
    params.delete("ok");
    params.delete("error");
    const qs = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  }, []);

  return null;
}
