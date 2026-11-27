"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Контейнер чата: при открытии прокручивается к последнему сообщению и остаётся
 * внизу при появлении новых. Если пользователь сам отлистал вверх — не мешаем.
 */
export function ChatScroll({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    // «приклеены» ли к низу: пока да — любое обновление прокручивает вниз
    let pinned = true;

    const pin = () => {
      node.scrollTop = node.scrollHeight;
    };

    const distanceToBottom = () => node.scrollHeight - node.scrollTop - node.clientHeight;

    const onScroll = () => {
      pinned = distanceToBottom() < 120;
    };

    const onUserIntent = () => {
      pinned = false;
    };

    onScroll();
    pin();

    // добиваем после гидратации, подгрузки шрифтов и картинок
    const raf = requestAnimationFrame(pin);
    const timers = [120, 400, 900].map((delay) => window.setTimeout(pin, delay));

    const observer = new MutationObserver(() => {
      if (pinned) pin();
    });
    observer.observe(node, { childList: true, subtree: true, characterData: true });

    node.addEventListener("scroll", onScroll, { passive: true });
    node.addEventListener("wheel", onUserIntent, { passive: true });
    node.addEventListener("touchmove", onUserIntent, { passive: true });
    node.addEventListener("keydown", onUserIntent);

    return () => {
      cancelAnimationFrame(raf);
      timers.forEach((timer) => window.clearTimeout(timer));
      observer.disconnect();
      node.removeEventListener("scroll", onScroll);
      node.removeEventListener("wheel", onUserIntent);
      node.removeEventListener("touchmove", onUserIntent);
      node.removeEventListener("keydown", onUserIntent);
    };
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
