"use client";

import { useEffect, useRef } from "react";
import { subscribe, type RealtimeData, type RealtimeEvent } from "@/lib/realtime/client";

/**
 * Подписка на событие реального времени.
 * Сравнение «пришло то же самое» — на стороне компонента через `isEqual`,
 * чтобы не делать лишний setState (защита от лишних ре-рендеров).
 */
export function useRealtimeEvent<E extends RealtimeEvent>(
  event: E,
  handler: (data: RealtimeData[E]) => void,
): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    return subscribe(event, (data) => handlerRef.current(data as RealtimeData[E]));
  }, [event]);
}
