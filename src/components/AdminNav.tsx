import Link from "next/link";
import { Alert } from "@/components/ui";

const OK: Record<string, string> = {
  approved: "Аккаунт подтверждён — пользователь может войти.",
  rejected: "Заявка отклонена.",
  role: "Роль изменена.",
  status: "Статус аккаунта обновлён.",
  adjust: "Баланс скорректирован, операция записана в журнал.",
  updated: "Профиль обновлён, класс записан в историю.",
  created: "Сотрудник создан. Передайте ему разовый пароль.",
  issued: "Награда выдана — обмен закрыт.",
  left: "Ученик отмечен выбывшим. Статистика за прошлые периоды сохранена.",
  returned: "Ученик снова в списках школы.",
  rate: "Ставка начисления обновлена.",
  level: "Уровень сохранён.",
  award: "Награда сохранена.",
};

const ERR: Record<string, string> = {
  "self-role": "Нельзя менять собственную роль.",
  "self-block": "Нельзя заблокировать самого себя.",
  "not-pending": "Заявка уже обработана.",
  "not-found": "Запись не найдена.",
  "class-format": "Класс в формате 10А: число от 1 до 11 и буква.",
  "level-name": "Укажите название уровня.",
  name: "Укажите фамилию и имя сотрудника.",
  email: "Некорректная рабочая почта.",
  role: "Выберите роль сотрудника.",
  exists: "Пользователь с такой почтой уже есть.",
  amount: "Укажите ненулевую сумму.",
  negative: "Баланс не может стать отрицательным.",
  rate: "Ставка должна быть от 1 до 1000.",
  "award-title": "Название награды слишком короткое.",
  "award-price": "Цена награды должна быть больше нуля.",
  forbidden: "Недостаточно прав.",
};

export function AdminAlerts({ ok, error }: { ok?: string; error?: string }) {
  if (!ok && !error) return null;
  if (ok) return <Alert kind="ok">{OK[ok] || "Сохранено."}</Alert>;
  return <Alert kind="error">{ERR[error!] || "Не удалось выполнить действие."}</Alert>;
}

export function AdminTabs({ active, pending }: { active: string; pending?: number }) {
  const tabs = [
    { href: "/admin/requests", label: "Заявки", count: pending },
    { href: "/admin/users", label: "Пользователи" },
    { href: "/admin/staff", label: "Сотрудники" },
    { href: "/admin/categories", label: "Категории" },
    { href: "/admin/levels", label: "Уровни" },
    { href: "/admin/awards", label: "Награды" },
    { href: "/admin/redemptions", label: "Выдача" },
  ];

  return (
    <div className="mb-5 flex flex-wrap items-center gap-1 border-b border-brand-100 pb-3">
      {tabs.map((t) => {
        const isActive = active === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition ${
              isActive ? "bg-brand-700 text-white" : "text-brand-600 hover:bg-brand-50"
            }`}
          >
            {t.label}
            {typeof t.count === "number" && t.count > 0 && (
              <span className={`rounded-full px-1.5 text-xs font-bold ${isActive ? "bg-white/20" : "bg-accent-500 text-white"}`}>
                {t.count}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}
