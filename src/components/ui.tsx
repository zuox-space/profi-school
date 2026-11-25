import { DeedStatus, UserStatus, type Role } from "@prisma/client";
import { ROLE_LABEL, STATUS_LABEL } from "@/lib/roles";
import { formatPoints } from "@/lib/points";
import { Coin } from "@/components/Icon";

export function DeedBadge({ status }: { status: DeedStatus }) {
  if (status === "APPROVED") return <span className="badge badge-green">✓ Подтверждено</span>;
  if (status === "REJECTED") return <span className="badge badge-red">Отклонено</span>;
  return <span className="badge badge-amber">⏳ На проверке</span>;
}

export function UserBadge({ status }: { status: UserStatus }) {
  if (status === "ACTIVE") return <span className="badge badge-green">Активен</span>;
  if (status === "PENDING") return <span className="badge badge-amber">Ждёт подтверждения</span>;
  if (status === "REJECTED") return <span className="badge badge-red">Отклонён</span>;
  return <span className="badge badge-red">Заблокирован</span>;
}

export function RoleTag({ role }: { role: Role }) {
  const color =
    role === "ADMIN"
      ? "bg-brand-800 text-white"
      : role === "CURATOR"
        ? "bg-brand-500/10 text-brand-600"
        : "bg-brand-50 text-brand-600";
  return <span className={`badge ${color}`}>{ROLE_LABEL[role]}</span>;
}

export function Balance({ value, size = 34 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-accent-50 px-2 py-0.5 ring-1 ring-accent-200">
      <Coin size={size} label={false} />
      <span className="whitespace-nowrap text-[15px] font-bold leading-none text-brand-900">{formatPoints(value)}</span>
      <span className="text-[10px] font-bold uppercase leading-none text-accent-700">КП</span>
    </span>
  );
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl2 border border-dashed border-brand-200 bg-white/60 px-6 py-12 text-center">
      <div className="text-3xl">🗂</div>
      <div className="mt-3 font-semibold text-brand-800">{title}</div>
      {text && <div className="mt-1 max-w-md text-sm text-brand-500">{text}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Stat({
  label,
  value,
  hint,
  accent = "brand",
}: {
  label: string;
  value: string | number;
  hint?: string;
  accent?: "brand" | "accent" | "green" | "brand-light";
}) {
  const bar = {
    brand: "bg-brand-600",
    accent: "bg-accent-500",
    green: "bg-accent-400",
    "brand-light": "bg-brand-300",
  }[accent];
  return (
    <div className="card relative overflow-hidden p-4">
      <span className={`absolute inset-y-0 left-0 w-1 ${bar}`} />
      <div className="text-xs font-medium uppercase tracking-wide text-brand-400">{label}</div>
      <div className="mt-1.5 text-xl font-bold text-brand-900">{value}</div>
      {hint && <div className="mt-1 text-xs text-brand-400">{hint}</div>}
    </div>
  );
}

export function Alert({ kind = "info", children }: { kind?: "info" | "ok" | "error" | "warn"; children: React.ReactNode }) {
  const styles = {
    info: "border-brand-200 bg-brand-50 text-brand-800",
    ok: "border-emerald-200 bg-emerald-50 text-emerald-800",
    error: "border-rose-200 bg-rose-50 text-rose-800",
    warn: "border-amber-200 bg-amber-50 text-amber-800",
  }[kind];
  return <div className={`mb-4 rounded-xl border px-4 py-3 text-sm ${styles}`}>{children}</div>;
}

export const STATUS_TEXT = STATUS_LABEL;
