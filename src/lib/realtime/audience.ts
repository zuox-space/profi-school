import type { Role } from "@prisma/client";

/** Кому доставлять событие. Данные никогда не уходят за пределы аудитории. */
export type Audience = {
  /** конкретные пользователи (например, владелец баланса) */
  userIds?: string[];
  /** сотрудники, которые могут проверять задания (куратор, админ) */
  staff?: boolean;
  /** только администраторы */
  admins?: boolean;
};

/** Доступно ли событие этому пользователю. Чистая функция — легко тестировать. */
export function isForUser(audience: Audience, user: { id: string; role: Role }): boolean {
  if (audience.userIds?.includes(user.id)) return true;
  if (audience.admins && user.role === "ADMIN") return true;
  if (audience.staff && (user.role === "CURATOR" || user.role === "ADMIN")) return true;
  return false;
}
