"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";

/** Регистрирует service worker и показывает кнопку установки, когда браузер её предлагает. */
export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    // В dev-режиме Next отдаёт чанки по одним и тем же адресам, а service worker
    // кэширует их как «неизменяемые». После правок это даёт старый код и ошибки
    // гидрации — поэтому в разработке SW снимаем и чистим кэши.
    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => regs.forEach((r) => r.unregister()))
        .catch(() => undefined);
      if (typeof caches !== "undefined") {
        caches
          .keys()
          .then((keys) => keys.filter((k) => k.startsWith("kp-")).forEach((k) => caches.delete(k)))
          .catch(() => undefined);
      }
      return;
    }

    const register = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((reg) => reg.update().catch(() => undefined))
        .catch(() => undefined);
    };
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);

  return null;
}

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function InstallPwa({ variant = "ghost" }: { variant?: "ghost" | "light" }) {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed || dismissed || !prompt) return null;

  const cls =
    variant === "light"
      ? "btn border border-white/25 bg-white/10 text-white hover:bg-white/20"
      : "btn btn-ghost";

  return (
    <button
      type="button"
      className={cls}
      onClick={async () => {
        try {
          await prompt.prompt();
          const choice = await prompt.userChoice;
          if (choice.outcome !== "accepted") setDismissed(true);
        } catch {
          setDismissed(true);
        } finally {
          setPrompt(null);
        }
      }}
    >
      <Icon name="plus" className="h-4 w-4" />
      Установить приложение
    </button>
  );
}
