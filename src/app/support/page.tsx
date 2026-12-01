import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { PageRealtime } from "@/components/realtime/PageRealtime";
import { AppShell, PageHeader } from "@/components/AppShell";
import { formatDateTime } from "@/lib/points";
import { isStaff } from "@/lib/roles";
import { sendSupportMessageAction } from "@/app/actions/social";
import { ChatForm } from "@/components/ChatForm";
import { ChatScroll } from "@/components/ChatScroll";
import { AutoReadSupport } from "@/components/realtime/AutoReadSupport";

export const dynamic = "force-dynamic";

/** Чат поддержки: ученик видит свой диалог, куратор — список обращений и выбранный чат. */
export default async function SupportPage({ searchParams }: { searchParams: { thread?: string } }) {
  const user = await requireUser();
  const staff = isStaff(user.role);

  const threads = staff
    ? await prisma.supportThread.findMany({
        include: { user: { select: { fullName: true, className: true } }, messages: { orderBy: { createdAt: "desc" }, take: 1 } },
        orderBy: { updatedAt: "desc" },
        take: 30,
      })
    : [];

  // Активный диалог сотрудника должен жить в адресе: иначе любой refresh
  // пересортировывает список и открывает ЧУЖОЙ чат — это и было «промигивание».
  if (staff && !searchParams.thread && threads[0]) {
    redirect(`/support?thread=${threads[0].id}`);
  }
  const activeId = staff ? searchParams.thread : undefined;
  const thread = staff
    ? activeId
      ? await prisma.supportThread.findUnique({ where: { id: activeId }, include: { user: true } })
      : null
    : searchParams.thread
      ? await prisma.supportThread.findFirst({
          where: { id: searchParams.thread, userId: user.id },
          include: { user: true },
        })
      : await prisma.supportThread.findFirst({ where: { userId: user.id }, include: { user: true }, orderBy: { updatedAt: "desc" } });

  const messages = thread
    ? await prisma.supportMessage.findMany({ where: { threadId: thread.id }, orderBy: { createdAt: "asc" }, take: 200 })
    : [];

  return (
    <AppShell user={user} active="/support">
      {thread && <AutoReadSupport threadId={thread.id} />}
      <div className="hidden lg:block">
      <PageHeader
        title="Поддержка"
        subtitle={staff ? "Обращения учеников. Ответьте — ученик увидит сообщение и уведомление." : "Задайте вопрос куратору: он ответит здесь и в уведомлениях."}
      />
      </div>

      <div className={`grid gap-3 ${staff ? "lg:grid-cols-[280px_minmax(0,1fr)]" : ""}`} style={{ minHeight: 0 }}>
        {staff && (
          <div className={`card overflow-hidden ${thread ? "hidden lg:block" : ""}`}>
            <div className="border-b border-brand-50 px-3 py-2 text-[13px] font-semibold text-brand-900">Диалоги: {threads.length}</div>
            <div className="max-h-[420px] divide-y divide-brand-50 overflow-y-auto">
              {threads.length === 0 && <div className="px-3 py-4 text-xs text-brand-400">Пока нет обращений.</div>}
              {threads.map((t) => (
                <Link
                  key={t.id}
                  href={`/support?thread=${t.id}`}
                  className={`block px-3 py-2 hover:bg-brand-50/60 ${t.id === activeId ? "bg-brand-50" : ""}`}
                >
                  <div className="truncate text-[13px] font-medium text-brand-900">{t.user.fullName}</div>
                  <div className="truncate text-xs text-brand-400">{t.messages[0]?.text || "—"}</div>
                </Link>
              ))}
            </div>
          </div>
        )}

        <div
          className={`card flex flex-col overflow-hidden lg:static lg:h-[560px] ${
            thread ? "sticky top-14 h-[calc(100dvh-8rem)] min-h-[300px]" : ""
          }`}
        >
          {thread ? (
            <>
              <div className="flex items-center justify-between border-b border-brand-50 px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  {staff && (
                    <Link href="/support" className="tap shrink-0 rounded-md px-1 text-brand-500 lg:hidden" aria-label="К списку диалогов">
                      ←
                    </Link>
                  )}
                  <div className="truncate text-[13px] font-semibold text-brand-900">{staff ? thread.user.fullName : "Чат с куратором"}</div>
                </div>

              </div>

              <ChatScroll className="scroll-slim flex-1 space-y-2 overflow-y-auto overscroll-contain p-3">
                {messages.length === 0 && <div className="text-xs text-brand-400">Напишите первое сообщение — куратор увидит его в поддержке.</div>}
                {messages.map((m) => {
                  const mine = staff ? m.fromStaff : !m.fromStaff;
                  return (
                    <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[85%] rounded-xl px-3 py-2 text-[13px] ${mine ? "bg-brand-700 text-white" : "bg-brand-50 text-brand-800"}`}>
                        <div className="whitespace-pre-wrap break-words">{m.text}</div>
                        <div className={`mt-0.5 text-[10px] ${mine ? "text-white/60" : "text-brand-400"}`}>
                          {m.fromStaff ? "куратор" : "ученик"} · {formatDateTime(m.createdAt)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </ChatScroll>

              <ChatForm action={sendSupportMessageAction} hidden={{ threadId: thread.id }} />
            </>
          ) : (
            <div className="m-3">
              <div className="text-[13px] font-semibold text-brand-900">Написать в поддержку</div>
              <p className="mt-0.5 text-[11.5px] text-brand-400">Опишите вопрос: с заданием, наградой или курпоинтами.</p>
              <div className="mt-2">
                <ChatForm action={sendSupportMessageAction} placeholder="Ваш вопрос…" />
              </div>
            </div>
          )}
        </div>
      </div>
      <PageRealtime events={["support.message"]} />
    </AppShell>
  );
}
