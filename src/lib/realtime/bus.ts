import "server-only";
import { EventEmitter } from "node:events";
import type { ApplicationStatus } from "@prisma/client";
import { isForUser, type Audience } from "@/lib/realtime/audience";

/**
 * Шина событий реального времени.
 *
 * Сейчас приложение живёт в одном инстансе (Docker Swarm, 1 реплика),
 * поэтому достаточно процесса Node. Когда появится больше реплик, реализацию
 * `publish`/`subscribe` меняем на Postgres LISTEN/NOTIFY — интерфейс останется тем же.
 */

export type RealtimePayloads = {
  /** Изменился баланс конкретного ученика. Никаких лишних полей — только цифры. */
  "balance.updated": { balance: number; totalEarned: number; level: string };
  /** Сменился статус заявки (отклик, отправка на проверку, зачёт, штраф...). */
  "application.updated": { applicationId: string; taskId: string; status: ApplicationStatus; studentId: string };
  /** Изменилось число новых заявок / откликов, ждущих проверки. */
  "nav.counts": { pendingUsers: number; pendingVerification: number };
  /** У пользователя изменилось число непрочитанных уведомлений/сообщений поддержки. */
  "notifications.updated": { notifications: number; support: number };
  /** Новое сообщение в чате поддержки. */
  "support.message": { threadId: string; userId: string; fromStaff: boolean };
  /** Новое сообщение в переписке по заданию. */
  "application.message": { applicationId: string; taskId: string; studentId: string; fromStaff: boolean };
};

export type RealtimeEventName = keyof RealtimePayloads;

type Envelope = {
  event: RealtimeEventName;
  data: RealtimePayloads[RealtimeEventName];
  audience: Audience;
};

const CHANNEL = "realtime";

// globalThis — чтобы слушатели переживали HMR в dev
const globalForBus = globalThis as unknown as { __kpRealtimeBus?: EventEmitter };
const emitter = globalForBus.__kpRealtimeBus ?? new EventEmitter();
emitter.setMaxListeners(0);
if (!globalForBus.__kpRealtimeBus) globalForBus.__kpRealtimeBus = emitter;

/** Опубликовать событие. Вызывать только после успешной записи в БД. */
export function publish<K extends RealtimeEventName>(
  event: K,
  data: RealtimePayloads[K],
  audience: Audience,
): void {
  const envelope: Envelope = { event, data, audience };
  emitter.emit(CHANNEL, envelope);
}

/** Подписка для SSE-соединения. Возвращает функцию отписки. */
export function subscribe(listener: (envelope: Envelope) => void): () => void {
  emitter.on(CHANNEL, listener);
  return () => emitter.off(CHANNEL, listener);
}

/** Количество активных SSE-соединений — для диагностики утечек. */
export function activeConnections(): number {
  return emitter.listenerCount(CHANNEL);
}

export { isForUser };
export type { Audience };
