import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { Icon } from "@/components/Icon";

const points = [
  { text: "Задания школы — в одном месте, без бумажных списков." },
  { text: "Куратор подтверждает задание, курпоинты начисляются по матрице ставок." },
  { text: "КП обмениваются на школьный мерч, музеи и мастер-классы." },
];

export function AuthLayout({
  title,
  subtitle,
  children,
  wide = false,
  showMascots = true,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  wide?: boolean;
  /** на странице регистрации зверюшки не нужны */
  showMascots?: boolean;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader>
        <Link href="/" className="tap rounded-lg border border-brand-200 px-3 py-1.5 text-[12.5px] font-semibold text-brand-700 hover:bg-brand-50">
          На главную
        </Link>
      </SiteHeader>
      <div className="grid flex-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <div className="relative z-10 hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-800 via-brand-700 to-brand-900 p-8 text-white lg:flex">
        <div className="hero-grid absolute inset-0 opacity-60" />
        
        <div className="relative">
          <h2 className="max-w-lg text-3xl font-bold leading-[1.15] tracking-tight sm:text-[34px]">
            Школьный обменник добрых дел на <span className="uppercase text-accent-300">курпоинты</span>
          </h2>
          <ul className="mt-6 max-w-md space-y-3 text-sm leading-relaxed text-brand-100">
            {points.map((p) => (
              <li key={p.text} className="flex gap-2.5">
                <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-accent-300" />
                <span>{p.text}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* зверюшки на десктопе живут в синей панели */}
        <div className="relative flex flex-1 items-center justify-center py-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/mascots-login.webp"
            alt=""
            aria-hidden
            className="w-[min(440px,92%)] max-w-none select-none drop-shadow-[0_18px_32px_rgba(0,20,35,0.35)]"
          />
        </div>

      </div>

      <div className="relative flex items-start justify-center bg-[radial-gradient(120%_90%_at_50%_0%,#eef4f7_0%,#ffffff_60%)] px-4 pb-10 pt-2 sm:py-14 lg:px-5">
        {/* тигрёнок выглядывает из-за синей панели на белом фоне */}

        <div className="pointer-events-none absolute inset-0 overflow-hidden"><div className="absolute -top-24 left-1/2 h-64 w-[min(560px,100%)] -translate-x-1/2 rounded-full bg-brand-100/60 blur-3xl" /></div>

        <div className={`relative mb-auto w-full lg:my-auto ${wide ? "max-w-md" : "max-w-sm"}`}>
          


          {/* на мобильном тигрёнок слева у края, в потоке — не перекрывает форму */}
          {showMascots && (
            <div className="mb-1 flex justify-center sm:mb-2 lg:hidden">
              {/* три зверюшки по центру над формой */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/mascots-login.webp"
                alt=""
                aria-hidden
                className="w-[190px] max-w-full select-none drop-shadow-[0_14px_24px_rgba(0,40,60,0.18)] sm:w-[230px]"
              />
            </div>
          )}

          <div className="relative rounded-2xl border border-brand-100 bg-white px-5 pb-5 pt-6 shadow-[0_24px_60px_-24px_rgba(0,61,88,0.35)] ring-1 ring-white/70 sm:px-6">
            <span className="absolute -top-px left-8 right-8 h-px bg-gradient-to-r from-transparent via-brand-200 to-transparent" />
            <h1 className="text-xl font-bold tracking-tight text-brand-900">{title}</h1>
            {subtitle && <p className="mt-1.5 text-sm text-brand-500">{subtitle}</p>}
            <div className="mt-5">{children}</div>
          </div>

          <p className="mt-4 px-1 text-center text-[11px] leading-snug text-brand-400 sm:text-[12px]">
            © 2026 ГБОУ Школа № 1298 · «Школьные дела» · курпоинты за добрые дела
          </p>
        </div>
      </div>
      </div>
    </div>
  );
}
