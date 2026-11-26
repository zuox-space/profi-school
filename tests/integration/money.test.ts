import assert from "node:assert/strict";
import test, { after } from "node:test";
import { prisma } from "../../src/lib/db";
import {
  AlreadyProcessedError,
  NotEnoughPointsError,
  accrueForApplication,
  chargePenalty,
  spendPoints,
} from "../../src/lib/services/points";

const created: { users: string[]; tasks: string[] } = { users: [], tasks: [] };

const suffix = () => Math.random().toString(36).slice(2, 8);

async function makeUser(balance: number) {
  const user = await prisma.user.create({
    data: {
      email: `test-${suffix()}@example.test`,
      passwordHash: "x",
      fullName: "Тестовый Ученик",
      role: "STUDENT",
      status: "ACTIVE",
      className: "7А",
      balance,
      totalEarned: balance,
    },
  });
  created.users.push(user.id);
  return user;
}

async function makeApplication(points: number) {
  const student = await makeUser(0);
  const category = await prisma.category.create({
    data: { code: `test-${suffix()}`, title: "Тест", unitLabel: "задание", pointsPerUnit: points },
  });
  const staff = await prisma.user.findFirstOrThrow({ where: { role: { in: ["ADMIN", "CURATOR"] } } });
  const task = await prisma.task.create({
    data: {
      title: `Тестовое задание ${suffix()}`,
      description: "Проверка сервисов начисления",
      points,
      slots: 1,
      eventDate: new Date(),
      categoryId: category.id,
      createdById: staff.id,
      status: "OPEN",
    },
  });
  created.tasks.push(task.id);
  const application = await prisma.taskApplication.create({
    data: { taskId: task.id, studentId: student.id, status: "SUBMITTED" },
  });
  return { application, student, task };
}

after(async () => {
  await prisma.transaction.deleteMany({ where: { userId: { in: created.users } } });
  await prisma.taskApplication.deleteMany({ where: { studentId: { in: created.users } } });
  await prisma.task.deleteMany({ where: { id: { in: created.tasks } } });
  await prisma.category.deleteMany({ where: { code: { startsWith: "test-" } } });
  await prisma.user.deleteMany({ where: { id: { in: created.users } } });
  await prisma.$disconnect();
});

test("нельзя списать больше, чем есть на балансе", async () => {
  const user = await makeUser(50);
  await assert.rejects(
    () => prisma.$transaction((tx) => spendPoints(tx, { userId: user.id, amount: 100, comment: "тест" })),
    (error: unknown) => error instanceof NotEnoughPointsError,
  );
  const fresh = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  assert.equal(fresh.balance, 50, "баланс не должен измениться при отказе");
});

test("параллельные списания: проходит только одно", async () => {
  const user = await makeUser(150);

  const results = await Promise.allSettled([
    prisma.$transaction((tx) => spendPoints(tx, { userId: user.id, amount: 100, comment: "первое" })),
    prisma.$transaction((tx) => spendPoints(tx, { userId: user.id, amount: 100, comment: "второе" })),
  ]);

  const ok = results.filter((r) => r.status === "fulfilled").length;
  const failed = results.filter((r) => r.status === "rejected").length;
  assert.equal(ok, 1, "должно пройти ровно одно списание");
  assert.equal(failed, 1, "второе списание должно быть отклонено");

  const fresh = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  assert.equal(fresh.balance, 50, "баланс 150 − 100 = 50");
  assert.ok(fresh.balance >= 0, "баланс не может стать отрицательным");
});

test("двойное начисление за одно задание невозможно (только после отправки на проверку)", async () => {
  const { application, student } = await makeApplication(100);
  const staff = await prisma.user.findFirstOrThrow({ where: { role: { in: ["ADMIN", "CURATOR"] } } });

  const results = await Promise.allSettled([
    prisma.$transaction((tx) =>
      accrueForApplication(tx, { applicationId: application.id, points: 100, actorId: staff.id, levelName: "Новичок" }),
    ),
    prisma.$transaction((tx) =>
      accrueForApplication(tx, { applicationId: application.id, points: 100, actorId: staff.id, levelName: "Новичок" }),
    ),
  ]);

  const ok = results.filter((r) => r.status === "fulfilled").length;
  assert.equal(ok, 1, "начисление должно пройти один раз");

  const fresh = await prisma.user.findUniqueOrThrow({ where: { id: student.id } });
  assert.equal(fresh.balance, 100, "начислено ровно 100 КП");
  assert.equal(fresh.totalEarned, 100);

  const accruals = await prisma.transaction.count({ where: { applicationId: application.id, type: "ACCRUAL" } });
  assert.equal(accruals, 1, "в журнале одна транзакция начисления");
});

test("штраф не уводит баланс в минус", async () => {
  const { application, student, task } = await makeApplication(100);
  const staff = await prisma.user.findFirstOrThrow({ where: { role: { in: ["ADMIN", "CURATOR"] } } });

  const result = await prisma.$transaction((tx) =>
    chargePenalty(tx, { applicationId: application.id, userId: student.id, penalty: 40, actorId: staff.id, title: task.title }),
  );

  assert.equal(result.charged, 0, "списывать нечего — баланс 0");
  assert.equal(result.balance, 0);
  const fresh = await prisma.user.findUniqueOrThrow({ where: { id: student.id } });
  assert.equal(fresh.balance, 0);
});

test("двойной разбор заявки отклоняется", async () => {
  const { application, student } = await makeApplication(100);
  const staff = await prisma.user.findFirstOrThrow({ where: { role: { in: ["ADMIN", "CURATOR"] } } });

  await prisma.$transaction((tx) =>
    accrueForApplication(tx, { applicationId: application.id, points: 100, actorId: staff.id, levelName: "Новичок" }),
  );
  await assert.rejects(
    () =>
      prisma.$transaction((tx) =>
        accrueForApplication(tx, { applicationId: application.id, points: 100, actorId: staff.id, levelName: "Новичок" }),
      ),
    (error: unknown) => error instanceof AlreadyProcessedError,
  );

  const fresh = await prisma.user.findUniqueOrThrow({ where: { id: student.id } });
  assert.equal(fresh.balance, 100, "повторный разбор не начисляет ещё раз");
});
