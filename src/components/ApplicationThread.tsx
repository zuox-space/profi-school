import { ChatForm } from "@/components/ChatForm";
import { ChatScroll } from "@/components/ChatScroll";
import { formatDateTime } from "@/lib/points";
import { sendMessageAction } from "@/app/actions/tasks";

type ThreadMessage = {
  id: string;
  text: string;
  createdAt: Date;
  authorId: string;
  author: { fullName: string; role: string };
};

type ThreadApplication = { id: string; messages: ThreadMessage[] };

/**
 * Переписка по отклику (ученик ↔ сотрудник).
 * Один и тот же компонент используется в карточке задания и на странице отклика.
 */
export function ApplicationThread({
  application,
  canWrite,
  taskId,
  userId,
  compact = false,
  title = "Чат с куратором",
}: {
  application: ThreadApplication;
  canWrite: boolean;
  taskId: string;
  userId: string;
  compact?: boolean;
  title?: string;
}) {
  return (
    <div id="chat" className={`scroll-mt-24 ${compact ? "mt-3" : "mt-4"}`}>
      <div className="mb-1.5 flex items-center justify-between text-xs text-brand-400">
        <span className="font-semibold uppercase tracking-wide">{title}</span>
        {application.messages.length > 0 && <span>{application.messages.length} сообщ.</span>}
      </div>

      <ChatScroll className="scroll-slim flex max-h-[46dvh] flex-col gap-2 overflow-y-auto overscroll-contain rounded-xl border border-brand-100 bg-brand-50/40 p-2.5 lg:max-h-[280px]">
        {application.messages.length === 0 && (
          <div className="py-3 text-center text-xs text-brand-400">Сообщений пока нет — напишите первым.</div>
        )}
        {application.messages.map((m) => {
          const mine = m.authorId === userId;
          const staff = m.author.role !== "STUDENT";
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-3 py-1.5 text-[13px] leading-snug ${
                  mine
                    ? "rounded-br-sm bg-brand-700 text-white"
                    : staff
                      ? "rounded-bl-sm bg-white text-brand-800 ring-1 ring-accent-200"
                      : "rounded-bl-sm bg-white text-brand-800 ring-1 ring-brand-100"
                }`}
              >
                {!mine && (
                  <div className="mb-0.5 flex items-center gap-1.5 text-[11px] font-medium text-brand-500">
                    <span className="min-w-0 truncate">{m.author.fullName}</span>
                    {staff && (
                      <span className="shrink-0 whitespace-nowrap rounded bg-accent-500 px-1.5 py-px text-[10px] font-semibold leading-4 text-white">
                        школа
                      </span>
                    )}
                  </div>
                )}
                <div className="whitespace-pre-line">{m.text}</div>
                <div className={`mt-0.5 text-right text-[10px] ${mine ? "text-brand-200" : "text-brand-400"}`}>
                  {formatDateTime(m.createdAt)}
                </div>
              </div>
            </div>
          );
        })}
      </ChatScroll>

      {canWrite && (
        <div className="mt-2">
          <ChatForm
            action={sendMessageAction}
            hidden={{ applicationId: application.id, taskId }}
            compact
            placeholder="Сообщение…"
          />
        </div>
      )}
    </div>
  );
}
