"use client";

/**
 * Одно SSE-соединение на вкладку.
 *
 * Компоненты подписываются на события через `subscribe`, соединение открывается
 * один раз и закрывается, когда отписался последний подписчик. Так бейджи и
 * баланс не открывают каждый свой EventSource.
 */

export type RealtimeData = {
  hello: {
    balance: number;
    totalEarned: number;
    level: string;
    pendingUsers: number;
    pendingVerification: number;
    notifications: number;
    support: number;
  };
  "balance.updated": { balance: number; totalEarned: number; level: string };
  "application.updated": { applicationId: string; taskId: string; status: string; studentId: string };
  "nav.counts": { pendingUsers: number; pendingVerification: number };
  "support.message": { threadId: string; userId: string; fromStaff: boolean };
  "application.message": { applicationId: string; taskId: string; studentId: string; fromStaff: boolean };
  "notifications.updated": { notifications: number; support: number };
};

export type RealtimeEvent = keyof RealtimeData;
type Handler = (data: RealtimeData[RealtimeEvent]) => void;

const EVENTS: RealtimeEvent[] = [
  "hello",
  "balance.updated",
  "application.updated",
  "nav.counts",
  "support.message",
  "application.message",
  "notifications.updated",
];

const listeners = new Map<RealtimeEvent, Set<Handler>>();

/**
 * Последние известные счётчики непрочитанного. Живут в модуле, поэтому
 * переживают клиентские переходы: иначе Next отдаёт страницу из router-cache
 * со старым числом и точка на колокольчике «возвращается» после прочтения.
 */
let knownInbox: { notifications: number; support: number } | null = null;

export function knownInboxCounts(): { notifications: number; support: number } | null {
  return knownInbox;
}

function rememberInbox(data: Partial<{ notifications: number; support: number }>) {
  knownInbox = {
    notifications: data.notifications ?? knownInbox?.notifications ?? 0,
    support: data.support ?? knownInbox?.support ?? 0,
  };
}
let source: EventSource | null = null;
/** сервер ответил 401/403 — переподключаться бессмысленно */
let disabled = false;
/** пауза перед закрытием: при переходах между страницами соединение переиспользуется */
const GRACE_MS = 2000;
let idleTimer: ReturnType<typeof setTimeout> | null = null;

function open(): void {
  if (typeof window === "undefined" || source || disabled) return;

  const es = new EventSource("/api/events");
  source = es;

  es.onopen = () => {
    disabled = false;
  };

  es.onerror = () => {
    if (es.readyState === EventSource.CLOSED) {
      // соединение закрыто сервером (истекла сессия или 4xx) — не спамим переподключениями
      disabled = true;
      es.close();
      source = null;
    }
    // readyState === CONNECTING: EventSource сам переподключится с задержкой из `retry:`
  };

  for (const event of EVENTS) {
    es.addEventListener(event, (message) => {
      let parsed: RealtimeData[RealtimeEvent];
      try {
        parsed = JSON.parse((message as MessageEvent<string>).data) as RealtimeData[RealtimeEvent];
      } catch {
        return;
      }
      if (event === "hello" || event === "notifications.updated") {
        rememberInbox(parsed as { notifications: number; support: number });
      }
      const handlers = listeners.get(event);
      if (!handlers?.size) return;
      handlers.forEach((handler) => handler(parsed));
    });
  }
}

function closeIfIdle(): void {
  if (listeners.size > 0) return;
  if (idleTimer) return;
  idleTimer = setTimeout(() => {
    idleTimer = null;
    if (listeners.size > 0) return;
    source?.close();
    source = null;
  }, GRACE_MS);
}

/** Подписка на событие; возвращает функцию отписки. */
export function subscribe(event: RealtimeEvent, handler: Handler): () => void {
  // новая страница / новое действие — снова пробуем подключиться,
  // даже если предыдущая попытка получила 401 (сессия могла обновиться)
  if (disabled) {
    disabled = false;
  }

  const bucket = listeners.get(event) ?? new Set<Handler>();
  bucket.add(handler);
  listeners.set(event, bucket);

  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
  if (!disabled) open();

  return () => {
    const current = listeners.get(event);
    current?.delete(handler);
    if (current && current.size === 0) listeners.delete(event);
    closeIfIdle();
  };
}
