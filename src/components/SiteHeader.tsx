import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/Logo";

/**
 * Общая шапка приложения: одинаковые высота, отступы и бренд-блок
 * на главной, на страницах входа/регистрации и внутри приложения.
 */
export function SiteHeader({
  children,
  href = "/",
  maxWidth = "max-w-6xl",
}: {
  children?: ReactNode;
  href?: string;
  maxWidth?: string;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-brand-100 bg-white/95 backdrop-blur">
      <div className={`mx-auto flex h-14 items-center justify-between gap-3 px-4 sm:px-6 ${maxWidth}`}>
        <Link href={href} className="flex min-w-0 items-center" aria-label="Школьные дела — на главную">
          <BrandMark />
        </Link>
        {children ? <div className="flex shrink-0 items-center gap-2">{children}</div> : null}
      </div>
    </header>
  );
}
