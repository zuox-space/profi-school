import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireAnyRole } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";
import { Alert } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { CAN_MANAGE_TASKS, ROLE_LABEL } from "@/lib/roles";
import { createTaskAction } from "@/app/actions/tasks";
import { LinksInput } from "@/components/LinksInput";
import { ParallelsInput } from "@/components/ParallelsInput";

export const dynamic = "force-dynamic";

export default async function NewTaskPage({ searchParams }: { searchParams: { error?: string } }) {
  const user = await requireAnyRole(CAN_MANAGE_TASKS);
  const categories = await prisma.category.findMany({ where: { isActive: true }, orderBy: { title: "asc" } });

  const today = new Date().toISOString().slice(0, 10);
  const inWeek = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().slice(0, 10);

  return (
    <AppShell user={user} active="/tasks">
      <div className="mb-4">
        <Link href="/tasks" className="text-sm font-medium text-brand-500 hover:text-brand-700">
          ← К списку заданий
        </Link>
      </div>

      <PageHeader
        title="Новое задание для учеников"
        subtitle="Задание увидят все ученики школы. Они откликаются, вы назначаете исполнителей и засчитываете выполнение."
      />


      <form action={createTaskAction} className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="card card-pad space-y-4">
          <div>
            <label className="label" htmlFor="title">Что нужно сделать</label>
            <input id="title" name="title" required className="input" placeholder="Провести квест для 5-х классов" />
          </div>

          <div>
            <label className="label" htmlFor="description">Описание задачи</label>
            <textarea
              id="description"
              name="description"
              required
              className="input min-h-[140px]"
              placeholder="Что входит в задачу, сколько человек нужно, что взять с собой, к кому обратиться"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="categoryId">Категория</label>
              <select id="categoryId" name="categoryId" className="input" defaultValue={categories[0]?.id}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="points">
                Сколько начислится за задание, КП
              </label>
              <input
                id="points"
                name="points"
                type="number"
                min="5"
                max="10000"
                step="1"
                defaultValue="100"
                required
                className="input"
              />
              <p className="mt-1 text-xs text-brand-400">Столько курпоинтов ученик получит, когда вы засчитаете выполнение.</p>
            </div>
            <div>
              <label className="label" htmlFor="slots">Сколько учеников нужно</label>
              <input id="slots" name="slots" type="number" min="1" max="30" defaultValue="2" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="location">Место</label>
              <input id="location" name="location" className="input" placeholder="Актовый зал, 2 этаж" />
            </div>
            <div>
              <label className="label" htmlFor="eventDate">Дата и время</label>
              <input id="eventDate" name="eventDate" type="date" required defaultValue={inWeek} min={today} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="deadline">Отклики до (необязательно)</label>
              <input id="deadline" name="deadline" type="date" defaultValue={inWeek} min={today} className="input" />
            </div>
          </div>

          <div>
            <label className="label">Ссылки на подробности</label>
            <LinksInput />
            <label className="mt-2 flex items-center gap-2 text-[13px] text-brand-600">
              <input type="checkbox" name="hot" className="h-4 w-4 rounded border-brand-300" />
              Горячий заказ — показывать первым у всех учеников
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Кому доступно</label>
<ParallelsInput />
            </div>
            <div>
              <label className="label" htmlFor="minLevel">Минимальный уровень</label>
              <select id="minLevel" name="minLevel" className="input" defaultValue="0">
                <option value="0">Любой уровень</option>
                <option value="100">Помощник и выше (100 КП)</option>
                <option value="300">Организатор и выше (300 КП)</option>
                <option value="600">Амбассадор (600 КП)</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="needsApproval">Как ученик получает задание</label>
              <select id="needsApproval" name="needsApproval" className="input" defaultValue="on">
                <option value="on">С согласованием — назначает куратор</option>
                <option value="off">Без согласования — можно взять сразу</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="photoPolicy">Фото для зачёта</label>
              <select id="photoPolicy" name="photoPolicy" className="input" defaultValue="NONE">
                <option value="NONE">Не нужно</option>
                <option value="OPTIONAL">Можно приложить (необязательно)</option>
                <option value="REQUIRED">Обязательно приложить фото</option>
              </select>
            </div>
          </div>
        </div>

        <div className="min-w-0 space-y-4">
          <div className="card card-pad bg-brand-800 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
                <Icon name="check" />
              </span>
              <div>
                <div className="text-sm font-semibold">Как это работает</div>
                <div className="text-xs text-brand-200">автор задания: {ROLE_LABEL[user.role]}</div>
              </div>
            </div>
            <ol className="mt-4 space-y-2.5 text-sm text-brand-100">
              <li>1. Ученики видят задание и откликаются (или берут сразу, если без согласования).</li>
              <li>2. В треде отклика можно уточнить детали.</li>
              <li>3. Вы назначаете исполнителя (или нескольких).</li>
              <li>4. После задания отмечаете «Выполнено» — КП начисляются автоматически.</li>
            </ol>
          </div>

          <div className="card card-pad">
            <div className="text-sm text-brand-600">
              Курпоинты начисляются из журнала транзакций: операцию нельзя «затереть», а баланс всегда
              объясним. Отменить начисление можно корректировкой в админке.
            </div>
          </div>

          <button className="btn btn-primary w-full py-3">Опубликовать задание</button>
          <Link href="/tasks" className="btn btn-ghost w-full">Отмена</Link>
        </div>
      </form>
    </AppShell>
  );
}
