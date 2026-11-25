import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Icon } from "@/components/Icon";
import { ReloadButton } from "@/components/ReloadButton";

export const metadata = { title: "Нет подключения" };

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-mist px-5 py-12">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-800">
          <Logo size={44} light />
        </div>
        <h1 className="mt-6 text-2xl font-bold text-brand-900">Нет подключения к сети</h1>
        <p className="mt-2 text-sm leading-relaxed text-brand-500">
          Приложение «Курпоинты» работает офлайн частично: открываются страницы, которые вы уже смотрели.
          Действия (добавление дела, отклик, обмен награды) требуют интернета.
        </p>

        <div className="mt-6 rounded-xl border border-brand-100 bg-white p-4 text-left text-sm text-brand-600">
          <div className="flex items-start gap-3">
            <Icon name="clock" className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
            <span>Проверьте Wi-Fi или мобильный интернет и попробуйте снова.</span>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <ReloadButton />
          <Link href="/dashboard" prefetch={false} className="btn btn-ghost">
            Открыть кэшированный кабинет
          </Link>
        </div>
      </div>
    </div>
  );
}
