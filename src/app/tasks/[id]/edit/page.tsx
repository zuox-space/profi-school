import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { canManageTasks, ROLE_LABEL } from "@/lib/roles";
import { updateTaskAction } from "@/app/actions/tasks";
import { LinksInput } from "@/components/LinksInput";
import { ParallelsInput } from "@/components/ParallelsInput";

export const dynamic = "force-dynamic";

export default async function EditTaskPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { error?: string };
}) {
  const user = await requireUser();
  if (!canManageTasks(user.role)) notFound();

  const task = await prisma.task.findUnique({ where: { id: params.id } });
  if (!task) notFound();
  // отменённое задание не редактируем даже по прямой ссылке
  if (task.status === "CANCELLED") redirect(`/tasks/${task.id}`);

  return (
    <AppShell user={user} active="/tasks">
      <div className="mb-2 flex items-center gap-2 text-sm text-brand-500">
        <Link href={`/tasks/${task.id}`} className="font-medium hover:text-brand-700">
          ← К заданию
        </Link>
      </div>

      <PageHeader
        title="Редактирование задания"
        subtitle={`${ROLE_LABEL[user.role]} · меняйте название, описание, ссылки и условия. История откликов сохраняется.`}
      />


      <form action={updateTaskAction} className="card card-pad max-w-2xl space-y-3">
        <input type="hidden" name="taskId" value={task.id} />
        <div>
          <label className="label" htmlFor="title">Название</label>
          <input id="title" name="title" defaultValue={task.title} required className="input" />
        </div>
        <div>
          <label className="label" htmlFor="description">Описание</label>
          <textarea id="description" name="description" defaultValue={task.description} required className="input min-h-[120px]" />
        </div>
        <div>
          <label className="label">Ссылки</label>
          <LinksInput defaultValue={(task.links as { title: string; url: string }[] | null) ?? []} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Кому доступно</label>
            <ParallelsInput defaultValue={task.audienceParallels} />
          </div>
          <div>
            <label className="label" htmlFor="minLevel">Минимальный уровень</label>
            <select id="minLevel" name="minLevel" defaultValue={String(task.minTotalEarned)} className="input">
              <option value="0">Любой</option>
              <option value="100">Помощник (100 КП)</option>
              <option value="300">Организатор (300 КП)</option>
              <option value="600">Амбассадор (600 КП)</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="needsApproval">Получение задания</label>
            <select id="needsApproval" name="needsApproval" defaultValue={task.needsApproval ? "on" : "off"} className="input">
              <option value="on">С согласованием</option>
              <option value="off">Без согласования</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="photoPolicy">Фото для зачёта</label>
            <select id="photoPolicy" name="photoPolicy" defaultValue={task.photoPolicy} className="input">
              <option value="NONE">Не нужно</option>
              <option value="OPTIONAL">По желанию</option>
              <option value="REQUIRED">Обязательно</option>
            </select>
          </div>
        </div>
        <label className="flex items-center gap-2 text-[13px] text-brand-600">
          <input type="checkbox" name="hot" defaultChecked={task.hot} className="h-4 w-4 rounded border-brand-300" />
          Горячий заказ — показывать первым у всех учеников
        </label>
        <div className="flex gap-2">
          <button className="btn btn-primary">Сохранить</button>
          <Link href={`/tasks/${task.id}`} className="btn btn-ghost">Отмена</Link>
        </div>
      </form>
    </AppShell>
  );
}
