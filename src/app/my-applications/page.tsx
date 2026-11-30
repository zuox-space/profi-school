import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { redirect } from "next/navigation";
import { isStaff } from "@/lib/roles";
import { PageRealtime } from "@/components/realtime/PageRealtime";
import { AppShell, PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/ui";
import { formatDate, formatPoints } from "@/lib/points";
import { APPLICATION_STATUS_LABEL, applicationTone, STAFF_APPLICATION_LABEL } from "@/lib/tasks";

export const dynamic = "force-dynamic";

/** Все отклики ученика на задания школы. */
export default async function MyApplicationsPage() {
  const user = await requireUser();
  // сотруднику здесь нечего смотреть — ему нужен разбор всех откликов
  if (isStaff(user.role)) redirect("/applications");

  const applications = await prisma.taskApplication.findMany({
    where: { studentId: user.id },
    include: { task: { include: { category: true } } },
    orderBy: { createdAt: "desc" },
  });

  const active = applications.filter((a) => a.status === "APPROVED");
  const pending = applications.filter((a) => a.status === "PENDING");

  return (
    <AppShell user={user} active="/my-applications">
      <PageHeader
        title="Мои отклики"
        subtitle={
          applications.length > 0
            ? `Всего ${applications.length}: ждут решения — ${pending.length}, вы назначены — ${active.length}.`
            : "Здесь появятся все задания, на которые вы откликнулись."
        }
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/my-history" className="btn btn-ghost">
              История выполнения
            </Link>
            <Link href="/tasks" className="btn btn-ghost">
              К заданиям
            </Link>
          </div>
        }
      />

      {applications.length === 0 ? (
        <EmptyState
          title="Пока нет откликов"
          text="Откройте «Задания школы», выберите подходящее и откликнитесь — оно появится здесь."
          action={
            <Link href="/tasks" className="btn btn-primary">
              Выбрать задание
            </Link>
          }
        />
      ) : (
        <div className="card divide-y divide-brand-50">
          {applications.map((a) => (
            <Link key={a.id} href={`/tasks/${a.taskId}`} className="flex items-center gap-3 px-4 py-3 hover:bg-brand-50/60">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-base">
                {a.task.category?.icon || "📌"}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold text-brand-900">{a.task.title}</div>
                <div className="truncate text-xs text-brand-400">
                  {formatDate(a.task.eventDate)} · {formatPoints(a.task.points)} КП · отклик {formatDate(a.createdAt)}
                </div>
              </div>
              <span className={`badge shrink-0 ${applicationTone(a.status)}`}>
                {user.role === "STUDENT" ? APPLICATION_STATUS_LABEL[a.status] : STAFF_APPLICATION_LABEL[a.status]}
              </span>
            </Link>
          ))}
        </div>
      )}
      <PageRealtime events={["application.updated"]} />
    </AppShell>
  );
}
