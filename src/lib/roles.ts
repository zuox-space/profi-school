import { Role, UserStatus } from "@prisma/client";

/** Ровно три роли: ученик, куратор проекта и администратор. */
export const ROLE_LABEL: Record<Role, string> = {
  STUDENT: "Ученик",
  CURATOR: "Куратор проекта",
  ADMIN: "Администратор",
};

export const ROLE_SHORT: Record<Role, string> = {
  STUDENT: "ученик",
  CURATOR: "куратор",
  ADMIN: "админ",
};

export const STATUS_LABEL: Record<UserStatus, string> = {
  PENDING: "Ожидает подтверждения",
  ACTIVE: "Активен",
  REJECTED: "Отклонён",
  BLOCKED: "Заблокирован",
};

/** Кто может проверять добрые дела и начислять курпоинты. */
export const CAN_VERIFY: Role[] = [Role.CURATOR, Role.ADMIN];

/** Полные права: заявки, роли, ставки, награды, задания, отчёты. */
export const CAN_ADMIN: Role[] = [Role.ADMIN];

/** Кто выдаёт награды по кодам и ведёт каталог наград. */
export const CAN_ISSUE: Role[] = [Role.CURATOR, Role.ADMIN];

/** Кто видит сводные отчёты по школе. */
export const CAN_REPORT: Role[] = [Role.CURATOR, Role.ADMIN];

/** Кто создаёт задания для учеников и распределяет отклики. */
export const CAN_MANAGE_TASKS: Role[] = [Role.CURATOR, Role.ADMIN];

/** Сотрудники школы (всё, что не ученик). */
export const STAFF_ROLES: Role[] = [Role.CURATOR, Role.ADMIN];

export function isStaff(role: Role) {
  return STAFF_ROLES.includes(role);
}

export function canVerify(role: Role) {
  return CAN_VERIFY.includes(role);
}

/** Полноценный доступ к администрированию — только у администратора. */
export function isAdmin(role: Role) {
  return CAN_ADMIN.includes(role);
}

export function canIssue(role: Role) {
  return CAN_ISSUE.includes(role);
}

export function canManageTasks(role: Role) {
  return CAN_MANAGE_TASKS.includes(role);
}
