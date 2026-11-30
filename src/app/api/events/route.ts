import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { canVerify, isAdmin } from "@/lib/roles";
import { activeConnections, subscribe } from "@/lib/realtime/bus";
import { isForUser } from "@/lib/realtime/audience";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
// поток держим открытым, пока клиент сам не закроет вкладку
export const maxDuration = 3600;

const HEARTBEAT_MS = 25000;

type Snapshot = {
  balance: number;
  totalEarned: number;
  level: string;
  pendingUsers: number;
  pendingVerification: number;
  notifications: number;
  support: number;
};

async function buildSnapshot(userId: string, role: string): Promise<Snapshot> {
  const [user, pendingUsers, pendingVerification, notifications, support] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { balance: true, totalEarned: true, level: true },
    }),
    isAdmin(role as never) ? prisma.user.count({ where: { status: "PENDING" } }) : Promise.resolve(0),
    canVerify(role as never) ? prisma.taskApplication.count({ where: { status: "SUBMITTED" } }) : Promise.resolve(0),
    prisma.notification.count({ where: { userId, readAt: null } }),
    role === "STUDENT"
      ? prisma.supportMessage.count({ where: { readAt: null, fromStaff: true, thread: { userId } } })
      : prisma.supportMessage.count({ where: { readAt: null, fromStaff: false } }),
  ]);

  return {
    balance: user.balance,
    totalEarned: user.totalEarned,
    level: user.level || "Новичок",
    pendingUsers,
    pendingVerification,
    notifications,
    support,
  };
}

/**
 * Server-Sent Events: один канал на вкладку.
 *
 * При подключении сразу отдаём snapshot (чтобы клиент не ждал первого события и
 * после переподключения получал актуальные цифры, а не пропущенные события),
 * дальше — только события, адресованные этому пользователю. Раз в 25 секунд
 * шлём комментарий-пинг, чтобы прокси не разрывали соединение.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("unauthorized", { status: 401 });

  const encoder = new TextEncoder();
  let closed = false;
  let unsubscribe: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let controllerRef: ReadableStreamDefaultController<Uint8Array> | null = null;

  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (heartbeat) clearInterval(heartbeat);
    unsubscribe?.();
    console.info(`[sse] close user=${user.id} active=${activeConnections()}`);
    try {
      controllerRef?.close();
    } catch {
      // поток уже закрыт клиентом
    }
  };

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controllerRef = controller;

      const send = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // клиент отключился (в том числе ECONNRESET) — это норма, не ошибка
          cleanup();
        }
      };

      const sendEvent = (event: string, data: unknown, id?: string) => {
        const lines: string[] = [];
        if (id) lines.push(`id: ${id}`);
        lines.push(`event: ${event}`, `data: ${JSON.stringify(data)}`);
        send(`${lines.join("\n")}\n\n`);
      };

      request.signal.addEventListener("abort", cleanup, { once: true });
      send("retry: 3000\n\n");

      try {
        const snapshot = await buildSnapshot(user.id, user.role);
        if (closed) return;
        sendEvent("hello", snapshot, `${Date.now()}`);
      } catch {
        if (closed) return;
        sendEvent("error", { message: "snapshot_failed" });
      }

      if (closed) return;

      unsubscribe = subscribe((envelope) => {
        if (closed) return;
        if (!isForUser(envelope.audience, { id: user.id, role: user.role })) return;
        sendEvent(envelope.event, envelope.data, `${Date.now()}`);
      });

      heartbeat = setInterval(() => send(": ping\n\n"), HEARTBEAT_MS);
      // для диагностики утечек: в логе видно, сколько соединений открыто
      console.info(`[sse] open user=${user.id} active=${activeConnections()}`);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
