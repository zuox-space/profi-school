import Link from "next/link";
import { requireUser } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";

export const dynamic = "force-dynamic";

const SECTIONS: { title: string; icon: string; items: string[] }[] = [
  {
    title: "Что такое курпоинты",
    icon: "🪙",
    items: [
      "Курпоинты (КП) — школьные баллы за добрые дела и задания школы.",
      "Их нельзя обменять на деньги и передать другому ученику.",
      "КП начисляются только после того, как куратор засчитал выполнение.",
    ],
  },
  {
    title: "Как взять задание",
    icon: "📋",
    items: [
      "Откройте «Задания школы» и выберите то, что вам подходит.",
      "Нажмите «Откликнуться»: если задание без согласования — вы сразу назначены, иначе ждём решения куратора.",
      "В чате задания можно задать вопрос куратору.",
      "Если передумали до назначения — отклик можно отозвать.",
    ],
  },
  {
    title: "Если задание не выполнено",
    icon: "⚠️",
    items: [
      "После согласования вы обязаны выполнить задание или предупредить куратора заранее.",
      "Если задание не выполнено, куратор отмечает «Не выполнил» и списывается штраф — 10% от суммы задания.",
      "Штраф не может сделать баланс отрицательным: списывается не больше, чем есть.",
      "Частые невыполнения снижают оценку надёжности в рейтинге.",
    ],
  },
  {
    title: "Награды и коды",
    icon: "🎁",
    items: [
      "Награду можно обменять на заработанные КП в маркетплейсе.",
      "После обмена вы получаете код — покажите его куратору, чтобы забрать награду.",
      "Код одноразовый: после выдачи он перестаёт действовать.",
      "Если награду сняли с продажи, уже полученные коды продолжают работать.",
    ],
  },
  {
    title: "Правила поведения",
    icon: "🤝",
    items: [
      "Уважайте других учеников и сотрудников — грубость и оскорбления недопустимы.",
      "Не выполняйте задания за других и не передавайте свои коды.",
      "Фото и ссылки в подтверждениях должны быть настоящими и вашими.",
      "Нарушения обсуждаются с классным руководителем и куратором.",
    ],
  },
  {
    title: "Поддержка",
    icon: "💬",
    items: [
      "Если что-то непонятно или сломалось — напишите в «Поддержку».",
      "Отвечают кураторы и администратор школы, обычно в течение учебного дня.",
      "Ответ придёт в поддержку и в уведомления.",
    ],
  },
];

export default async function RulesPage() {
  const user = await requireUser();

  return (
    <AppShell user={user} active="/rules">
      <PageHeader
        title="Правила сервиса"
        subtitle="Коротко и по делу: как работают задания, курпоинты, награды и что будет, если задание не выполнено."
      />

      <div className="grid gap-3 sm:grid-cols-2">
        {SECTIONS.map((s) => (
          <section key={s.title} className="card p-4">
            <div className="flex items-center gap-2">
              <span className="text-lg">{s.icon}</span>
              <h2 className="text-sm font-semibold text-brand-900">{s.title}</h2>
            </div>
            <ul className="mt-2 space-y-1.5">
              {s.items.map((t) => (
                <li key={t} className="flex gap-2 text-[13px] leading-relaxed text-brand-600">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-500" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="card mt-3 p-4">
        <div className="text-sm font-semibold text-brand-900">Остались вопросы?</div>
        <p className="mt-1 text-[13px] text-brand-600">Напишите в поддержку — ответят кураторы школы.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link href="/support" className="btn btn-primary px-3 py-1.5 text-[13px]">
            Открыть поддержку
          </Link>
          {user.role === "STUDENT" && (
            <Link href="/tasks" className="btn btn-ghost px-3 py-1.5 text-[13px]">
              К заданиям
            </Link>
          )}
        </div>
      </div>
    </AppShell>
  );
}
