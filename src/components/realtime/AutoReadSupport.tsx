"use client";

import { useEffect, useRef } from "react";
import { markSupportReadAction } from "@/app/actions/social";

/**
 * Тихо помечает входящие прочитанными после того, как пользователь реально открыл
 * страницу. Именно после монтирования: раньше это делалось в рендере, из-за чего
 * прочтение срабатывало даже на префетче ссылки (наведение мышью), а бейджи гасли
 * «сами по себе».
 */
export function AutoReadSupport({ threadId }: { threadId?: string }) {
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    void markSupportReadAction(threadId);
  }, [threadId]);

  return null;
}
