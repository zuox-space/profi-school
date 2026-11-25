import type { ApplicationStatus, TaskStatus } from "@prisma/client";

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  OPEN: "Набор открыт",
  CLOSED: "Набор закрыт",
  CANCELLED: "Отменено",
};

export const APPLICATION_STATUS_LABEL: Record<ApplicationStatus, string> = {
  PENDING: "Отклик на рассмотрении",
  APPROVED: "Вы назначены",
  REJECTED: "Отклик отклонён",
  WITHDRAWN: "Отклик отозван",
  SUBMITTED: "Отправлено на проверку",
  COMPLETED: "Выполнено, КП начислены",
  NO_SHOW: "Не выполнено — штраф 10%",
};

/** Подписи для сотрудника: он смотрит на заявку со стороны школы. */
export const STAFF_APPLICATION_LABEL: Record<ApplicationStatus, string> = {
  PENDING: "Ждёт решения",
  APPROVED: "Назначен",
  REJECTED: "Отклонён",
  WITHDRAWN: "Отозван учеником",
  SUBMITTED: "На проверке",
  COMPLETED: "Выполнено",
  NO_SHOW: "Не выполнил",
};

export const APPLICATION_STATUS_HINT: Record<ApplicationStatus, string> = {
  PENDING: "Администратор рассмотрит отклик и подтвердит назначение.",
  APPROVED: "Приходите на задание. После выполнения администратор засчитает его и начислит курпоинты.",
  REJECTED: "Можно откликнуться на другое задание из списка.",
  WITHDRAWN: "Вы отозвали отклик.",
  SUBMITTED: "Куратор проверит подтверждение и засчитает выполнение.",
  COMPLETED: "Курпоинты уже на балансе — обменяйте их в маркетплейсе.",
  NO_SHOW: "Согласовали, но задание не выполнено — списан штраф 10% от суммы.",
};

export function applicationTone(status: ApplicationStatus) {
  switch (status) {
    case "SUBMITTED":
      return "badge-amber";
    case "APPROVED":
      return "badge-green";
    case "COMPLETED":
      return "badge-blue";
    case "REJECTED":
    case "WITHDRAWN":
      return "badge-red";
    default:
      return "badge-amber";
  }
}

/** Сколько мест ещё свободно: всего слотов минус назначенные и выполненные. */
export function freeSlots(slots: number, taken: number) {
  return Math.max(0, slots - taken);
}
