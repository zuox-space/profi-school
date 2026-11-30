"use client";

import { useEffect, useRef } from "react";
import { markAllNotificationsReadAction } from "@/app/actions/social";

/**
 * Открыли список уведомлений — считаем их прочитанными и гасим точку на колокольчике.
 * Делаем это после монтирования, а не в рендере: иначе Next успевал выполнить
 * отметку ещё на префетче ссылки, до реального открытия страницы.
 */
export function AutoReadNotifications() {
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    void markAllNotificationsReadAction();
  }, []);

  return null;
}
