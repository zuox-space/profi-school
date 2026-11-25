import type { Prisma, PrismaClient } from "@prisma/client";

/** Клиент внутри транзакции или обычный клиент Prisma. */
export type Db = PrismaClient | Prisma.TransactionClient;

export class NotEnoughPointsError extends Error {}
export class AlreadyProcessedError extends Error {}

/**
 * Списание курпоинтов: условный UPDATE, который проходит только если денег хватает.
 * Возвращает баланс после списания. Такой апдейт атомарен на уровне БД,
 * поэтому параллельные покупки не могут увести баланс в минус.
 */
export async function spendPoints(
  db: Db,
  params: { userId: string; amount: number; comment: string; redemptionId?: string },
): Promise<number> {
  if (params.amount <= 0) throw new NotEnoughPointsError("amount must be positive");

  const paid = await db.user.updateMany({
    where: { id: params.userId, balance: { gte: params.amount } },
    data: { balance: { decrement: params.amount } },
  });
  if (paid.count === 0) throw new NotEnoughPointsError("balance is too low");

  const fresh = await db.user.findUniqueOrThrow({ where: { id: params.userId }, select: { balance: true } });

  await db.transaction.create({
    data: {
      userId: params.userId,
      type: "SPEND",
      amount: -params.amount,
      balanceAfter: fresh.balance,
      comment: params.comment,
      redemptionId: params.redemptionId,
    },
  });

  return fresh.balance;
}

/**
 * Начисление за выполненное задание.
 * Статус заявки меняется условно (APPROVED/SUBMITTED → COMPLETED): второй
 * параллельный зачёт получит AlreadyProcessedError и денег не начислит.
 */
export async function accrueForApplication(
  db: Db,
  params: { applicationId: string; points: number; actorId: string; levelName: string; note?: string | null; classSnapshot?: string | null },
): Promise<{ balance: number; totalEarned: number }> {
  const moved = await db.taskApplication.updateMany({
    where: { id: params.applicationId, status: { in: ["APPROVED", "SUBMITTED"] } },
    data: { status: "COMPLETED", completedAt: new Date(), classSnapshot: params.classSnapshot ?? null, note: params.note ?? null },
  });
  if (moved.count === 0) throw new AlreadyProcessedError("application already processed");

  const app = await db.taskApplication.findUniqueOrThrow({
    where: { id: params.applicationId },
    select: { studentId: true, task: { select: { title: true } } },
  });

  const student = await db.user.update({
    where: { id: app.studentId },
    data: { balance: { increment: params.points }, totalEarned: { increment: params.points } },
    select: { balance: true, totalEarned: true, level: true },
  });

  if (student.level !== params.levelName) {
    await db.user.update({ where: { id: app.studentId }, data: { level: params.levelName } });
  }

  await db.transaction.create({
    data: {
      userId: app.studentId,
      type: "ACCRUAL",
      amount: params.points,
      balanceAfter: student.balance,
      comment: `Задание выполнено: ${app.task.title}`,
      applicationId: params.applicationId,
      createdById: params.actorId,
    },
  });

  return { balance: student.balance, totalEarned: student.totalEarned };
}

/**
 * Штраф за невыполнение: списываем не больше, чем есть на балансе (атомарно),
 * чтобы два параллельных штрафа не сделали баланс отрицательным.
 */
export async function chargePenalty(
  db: Db,
  params: { applicationId: string; userId: string; penalty: number; actorId: string; title: string },
): Promise<{ charged: number; balance: number }> {
  const current = await db.user.findUniqueOrThrow({ where: { id: params.userId }, select: { balance: true } });
  const take = Math.min(current.balance, params.penalty);

  const charged = take > 0
    ? await db.user.updateMany({
        where: { id: params.userId, balance: { gte: take } },
        data: { balance: { decrement: take } },
      })
    : { count: 0 };

  const finalTake = charged.count > 0 ? take : 0;
  const fresh = await db.user.findUniqueOrThrow({ where: { id: params.userId }, select: { balance: true } });

  // списывать нечего — денег не двигаем и журнал не пишем (нулевых транзакций не бывает)
  if (finalTake === 0) return { charged: 0, balance: fresh.balance };

  await db.transaction.create({
    data: {
      userId: params.userId,
      type: "PENALTY",
      amount: -finalTake,
      balanceAfter: fresh.balance,
      comment: `Штраф за невыполнение: ${params.title}`,
      applicationId: params.applicationId,
      createdById: params.actorId,
    },
  });

  return { charged: finalTake, balance: fresh.balance };
}
