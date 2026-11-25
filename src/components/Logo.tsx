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
      <Logo size={34} />
      <div className="leading-tight">
        <div className={light ? "text-[15px] font-bold text-white" : "text-[15px] font-bold text-brand-800"}>
          Школьные дела
        </div>
        <div className={light ? "text-xs font-medium text-brand-200" : "text-xs font-medium text-brand-500"}>
          школа № 1298
        </div>
      </div>
    </div>
  );
}
