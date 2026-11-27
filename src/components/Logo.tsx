import Image from "next/image";

export function Logo({ size = 36, className = "" }: { size?: number; className?: string; light?: boolean }) {
  return (
    <Image
      src="/logo.png"
      alt="Школьные дела"
      width={size}
      height={size}
      priority
      className={`rounded-[26%] ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

export function BrandMark({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      {/* на телефоне — компактнее, на десктопе — крупнее: шапка выглядит одинаково во всех разделах */}
      <span className="sm:hidden">
        <Logo size={26} />
      </span>
      <span className="hidden sm:block">
        <Logo size={34} />
      </span>
      <div className="leading-tight">
        <div className={`whitespace-nowrap text-[13px] font-bold sm:text-[15px] ${light ? "text-white" : "text-brand-800"}`}>
          Школьные дела
        </div>
        <div className={`hidden whitespace-nowrap text-xs font-medium sm:block ${light ? "text-brand-200" : "text-brand-500"}`}>
          школа № 1298
        </div>
      </div>
    </div>
  );
}
