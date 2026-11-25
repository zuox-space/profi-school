-- Инварианты данных, которые Prisma не умеет описывать в schema.prisma.
-- Применяется идемпотентно: pnpm db:constraints

-- Баланс и заработок не могут быть отрицательными
ALTER TABLE "User" DROP CONSTRAINT IF EXISTS user_balance_non_negative;
ALTER TABLE "User" ADD CONSTRAINT user_balance_non_negative CHECK (balance >= 0);

ALTER TABLE "User" DROP CONSTRAINT IF EXISTS user_total_earned_non_negative;
ALTER TABLE "User" ADD CONSTRAINT user_total_earned_non_negative CHECK ("totalEarned" >= 0);

-- Награда: цена и остаток не отрицательные
ALTER TABLE "Award" DROP CONSTRAINT IF EXISTS award_price_non_negative;
ALTER TABLE "Award" ADD CONSTRAINT award_price_non_negative CHECK (price >= 0);

ALTER TABLE "Award" DROP CONSTRAINT IF EXISTS award_stock_non_negative;
ALTER TABLE "Award" ADD CONSTRAINT award_stock_non_negative CHECK (stock >= 0);

-- Задание: сумма и число слотов
ALTER TABLE "Task" DROP CONSTRAINT IF EXISTS task_points_non_negative;
ALTER TABLE "Task" ADD CONSTRAINT task_points_non_negative CHECK (points >= 0);

ALTER TABLE "Task" DROP CONSTRAINT IF EXISTS task_slots_positive;
ALTER TABLE "Task" ADD CONSTRAINT task_slots_positive CHECK (slots > 0);

-- Уровни: порог не отрицательный
ALTER TABLE "Level" DROP CONSTRAINT IF EXISTS level_min_non_negative;
ALTER TABLE "Level" ADD CONSTRAINT level_min_non_negative CHECK ("minTotalEarned" >= 0);

-- Транзакция не может быть нулевой
ALTER TABLE "Transaction" DROP CONSTRAINT IF EXISTS transaction_amount_non_zero;
ALTER TABLE "Transaction" ADD CONSTRAINT transaction_amount_non_zero CHECK (amount <> 0);

-- Одно задание — одно начисление: защита от двойного зачёта на уровне БД
DROP INDEX IF EXISTS transaction_accrual_once;
CREATE UNIQUE INDEX transaction_accrual_once
  ON "Transaction" ("applicationId")
  WHERE type = 'ACCRUAL' AND "applicationId" IS NOT NULL;

-- Одна покупка — одна транзакция списания
DROP INDEX IF EXISTS transaction_redemption_once;
CREATE UNIQUE INDEX transaction_redemption_once
  ON "Transaction" ("redemptionId")
  WHERE "redemptionId" IS NOT NULL;

-- Код получения награды уникален
DROP INDEX IF EXISTS redemption_code_unique;
CREATE UNIQUE INDEX redemption_code_unique ON "Redemption" (code);

-- Быстрый поиск непрочитанных уведомлений
DROP INDEX IF EXISTS notification_unread_idx;
CREATE INDEX notification_unread_idx ON "Notification" ("userId", "readAt");
