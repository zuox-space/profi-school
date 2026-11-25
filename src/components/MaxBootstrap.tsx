"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type MaxWebApp = {
  initData?: string;
  initDataUnsafe?: { user?: { id?: number; first_name?: string; last_name?: string; username?: string } };
  platform?: string;
  version?: string;
};

type Status = "idle" | "auth" | "linked" | "error";

/**
 * Автоматический вход внутри мини-приложения MAX.
 * Работает только когда страница открыта из MAX: там есть window.WebApp с initData.
 * В обычном браузере компонент ничего не делает.
 */
export function MaxBootstrap() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    const waitForBridge = async (): Promise<MaxWebApp | null> => {
      for (let i = 0; i < 20; i++) {
        const wa = (window as unknown as { WebApp?: MaxWebApp }).WebApp;
        if (wa?.initData) return wa;
        await new Promise((r) => setTimeout(r, 200));
      }
      return null;
    };

    (async () => {
      const wa = await waitForBridge();
      if (!wa?.initData || cancelled) return;
      setStatus("auth");
      try {
        const res = await fetch("/api/max/auth", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ initData: wa.initData }),
        });
        const data = (await res.json()) as { ok: boolean; reason?: string; maxId?: string };

        if (cancelled) return;

        if (data.ok) {
          setStatus("linked");
          router.replace("/dashboard");
          router.refresh();
          return;
        }

        if (data.reason === "not_linked") {
          setStatus("linked");
          router.replace(`/register?max=1`);
          return;
        }

        setStatus("error");
        setMessage(
          data.reason === "pending"
            ? "Аккаунт ещё не подтверждён администратором"
            : data.reason === "blocked"
              ? "Аккаунт заблокирован"
              : "Не удалось войти через MAX",
        );
      } catch {
        if (!cancelled) {
          setStatus("error");
          setMessage("Нет связи с сервером");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  if (status === "idle") return null;

  return (
    <div className="fixed inset-x-0 bottom-3 z-50 mx-auto w-fit rounded-full bg-brand-800/95 px-4 py-2 text-xs font-medium text-white shadow-lg">
      {status === "auth" ? "Вход через MAX…" : message}
    </div>
  );
}
