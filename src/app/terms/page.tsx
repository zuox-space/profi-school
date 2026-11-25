import Link from "next/link";
import { requireUser } from "@/lib/session";
import { AppShell, PageHeader } from "@/components/AppShell";

export const dynamic = "force-dynamic";

/** Пользовательское соглашение платформы «Школьные дела». */
export default async function TermsPage() {
  const user = await requireUser();

  return (
    <AppShell user={user} active="/terms">
      <PageHeader
        title="Пользовательское соглашение"
        subtitle="Короткий и понятный документ: что вы принимаете, когда пользуетесь платформой «Школьные дела»."
        action={
          <Link href="/rules" className="btn btn-ghost">
            Правила платформы
          </Link>
        }
      />

      <div className="card max-w-3xl space-y-4 p-4 text-[13px] leading-relaxed text-brand-600">
        <section>
          <h2 className="text-sm font-semibold text-brand-900">1. Кто может пользоваться</h2>
          <p className="mt-1">
            Сервис предназначен для учеников, кураторов и сотрудников ГБОУ Школа № 1298. Ученик регистрируется сам,
            сотрудники создаются администратором школы. Аккаунт принадлежит школе и используется только в учебных целях.
          </p>
        </section>

        <section>
          <h2 className="text-sm font-semibold text-brand-900">2. Данные</h2>
          <p className="mt-1">
            Мы храним имя, класс, почту и историю участия в заданиях, чтобы начислять курпоинты и вести отчёты.
            Пароль хранится в защищённом виде и никому не передаётся. Передавать свой аккаунт другому человеку нельзя.
          </p>
        </section>

        <section>
          <h2 className="text-sm font-semibold text-brand-900">3. Курпоинты</h2>
          <p className="mt-1">
            Курпоинты — внутренние школьные баллы. Они не являются деньгами, не выводятся и не передаются другим ученикам.
            Начисление возможно только после подтверждения выполнения задания куратором.
          </p>
        </section>

        <section>
          <h2 className="text-sm font-semibold text-brand-900">4. Ответственность ученика</h2>
          <p className="mt-1">
            Ученик обязуется выполнять задания добросовестно, не подделывать фото и подтверждения, уважать других
            участников. За невыполнение согласованного задания предусмотрен штраф — 10% от суммы задания.
          </p>
        </section>

        <section>
          <h2 className="text-sm font-semibold text-brand-900">5. Изменения</h2>
          <p className="mt-1">
            Школа может уточнять правила и условия наград. Актуальная версия всегда доступна на этой странице и в
            разделе «Правила платформы».
          </p>
        </section>

        <div className="rounded-lg bg-brand-50 p-3 text-xs">
          Вопросы по соглашению — через раздел{" "}
          <Link href="/support" className="font-semibold text-brand-700 underline">
            «Поддержка»
          </Link>
          .
        </div>
      </div>
    </AppShell>
  );
}
