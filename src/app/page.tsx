import Link from "next/link";
import { Logo } from "@/components/Logo";
import { SiteHeader } from "@/components/SiteHeader";
import { Icon } from "@/components/Icon";
import { InstallPwa } from "@/components/Pwa";
import { prisma } from "@/lib/db";
import { formatPoints } from "@/lib/points";

export const dynamic = "force-dynamic";

const steps = [
  { icon: "clipboard" as const, title: "Выберите задание", text: "Школа публикует задания: квесты, помощь на мероприятиях, медиа, спорт." },
  { icon: "check" as const, title: "Откликнитесь и выполните", text: "Куратор подтверждает участие, вы задаёте вопросы прямо в карточке задания." },
  { icon: "gift" as const, title: "Получите курпоинты", text: "Куратор засчитывает выполнение — КП приходят на баланс и меняются на награды." },
];

export default async function LandingPage() {
  const awards = await prisma.award.findMany({ where: { isActive: true }, orderBy: { price: "asc" }, take: 3 });

  return (
    <div className="min-h-screen bg-white">
      <SiteHeader>
        <span className="hidden sm:inline-flex">
          <InstallPwa />
        </span>
        <Link href="/login" className="btn btn-primary px-4 py-1.5 text-[13px]">
          Войти
        </Link>
      </SiteHeader>

      <section className="hero-wrap relative">
      <div className="relative overflow-hidden bg-gradient-to-br from-brand-800 via-brand-700 to-brand-900 text-white">
        <div className="hero-grid absolute inset-0 opacity-60" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-5 py-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)] lg:py-14 2xl:max-w-[1520px] 3xl:max-w-[1960px]">
          <div>
            <span className="badge bg-white/15 text-white">Задания · курпоинты · награды</span>
            <h1 className="mt-4 text-3xl font-bold leading-[1.15] tracking-tight sm:text-4xl">
              Задания школы
              <br />
              превращаются в <span className="uppercase text-accent-300">курпоинты</span>
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-brand-100">
              Школьные задания в одном месте: откликаетесь, выполняете, куратор засчитывает —
              курпоинты обмениваются на реальные награды.
            </p>
            <div className="mt-8 flex gap-2 sm:gap-3">
              <Link
                href="/register"
                className="btn btn-accent flex-1 px-3 py-2.5 text-center text-[12.5px] whitespace-nowrap sm:flex-none sm:px-5 sm:text-[13px]"
              >
                Начать участвовать
              </Link>
              <Link
                href="/login"
                className="btn flex-1 border border-white/25 bg-white/10 px-3 py-2.5 text-center text-[12.5px] whitespace-nowrap text-white hover:bg-white/20 sm:flex-none sm:px-5 sm:text-[13px]"
              >
                У меня есть аккаунт
              </Link>
            </div>

          </div>

          <div className="relative mt-24 flex items-center justify-center sm:mt-0">
            {/* зверюшки свисают сверху над карточкой — как на десктопе, только на телефоне */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/mascots.png"
              alt=""
              aria-hidden
              className="pointer-events-none absolute left-1/2 z-30 w-[232px] max-w-[82%] -translate-x-1/2 select-none sm:hidden"
              style={{ bottom: "calc(100% - 8px)" }}
            />
            <div className="relative z-20 w-full rounded-2xl bg-white p-4 text-ink shadow-xl sm:max-w-xs">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-brand-400">Мой баланс</div>
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-3xl font-bold text-brand-900">1 240</span>
                  <span className="text-sm font-semibold text-brand-500">КП</span>
                </div>
              </div>
              <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-brand-100">
                <div className="h-full w-[74%] rounded-full bg-gradient-to-r from-accent-500 to-brand-500" />
              </div>
              <div className="mt-2 flex justify-between text-xs text-brand-500">
                <span>🏅 Организатор</span>
                <span>осталось 260 КП</span>
              </div>
              <div className="mt-5 space-y-2.5">
                {[
                  ["Помощь на школьном квесте", "+100", "подтверждено"],
                  ["Сбор макулатуры, 7 кг", "+60", "подтверждено"],
                  ["Репетиторство, 6 класс", "+90", "на проверке"],
                ].map(([t, p, s]) => (
                  <div key={t} className="flex items-center justify-between rounded-xl border border-brand-100 px-3 py-2">
                    <div>
                      <div className="text-[13px] font-semibold text-brand-900">{t}</div>
                      <div className="text-xs text-brand-400">{s}</div>
                    </div>
                    <span className={`text-[13px] font-bold ${s === "на проверке" ? "text-amber-600" : "text-emerald-600"}`}>{p} КП</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <img
        src="/mascots.png"
        alt=""
        aria-hidden
        className="pointer-events-none absolute bottom-0 left-[48%] z-20 hidden w-[290px] max-w-none -translate-x-1/2 translate-y-[10.5px] select-none drop-shadow-[0_7px_12px_rgba(0,61,88,0.16)] sm:block lg:left-[46%] lg:w-[340px]"
      />
    </section>

      <section className="mx-auto max-w-6xl px-5 py-10 2xl:max-w-[1520px] 3xl:max-w-[1960px]">
        <h2 className="text-xl font-bold text-brand-900 sm:text-2xl">Как это работает</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {steps.map((s, i) => (
            <div key={s.title} className="card card-pad">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon name={s.icon} />
                </span>
                <span className="text-xs font-bold text-brand-300">0{i + 1}</span>
              </div>
              <h3 className="mt-4 text-lg font-semibold text-brand-900">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-brand-500">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      
      <section className="border-y border-brand-100 bg-mist">
        <div className="mx-auto max-w-6xl px-5 py-10 2xl:max-w-[1520px] 3xl:max-w-[1960px]">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-brand-900 sm:text-2xl">Что можно получить за КП</h2>
              <p className="mt-1 text-sm text-brand-500">Примеры наград из маркетплейса</p>
            </div>

          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {awards.map((a) => (
              <div key={a.id} className="card card-pad flex min-w-0 items-center gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-2xl">{a.emoji}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-brand-900">{a.title}</div>
                  <div className="truncate text-sm text-brand-500">{a.partner || "Школа № 1298"}</div>
                </div>
                <div className="whitespace-nowrap font-bold text-brand-700">{formatPoints(a.price)} КП</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-brand-100 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 text-sm text-brand-400 2xl:max-w-[1520px] 3xl:max-w-[1960px]">
          <span>© 2026 ГБОУ Школа № 1298 · «Школьные дела»</span>
        </div>
      </footer>
    </div>
  );
}

