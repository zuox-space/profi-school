import io, re
base = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src"

# actions/awards.ts -> spendPoints
p = base + r"\app\actions\awards.ts"
s = io.open(p, encoding="utf-8").read()
s = s.replace('import { getCurrentUser } from "@/lib/auth";', 'import { getCurrentUser } from "@/lib/auth";\nimport { NotEnoughPointsError, spendPoints } from "@/lib/services/points";')
old = re.search(r"      const paid = await tx\.user\.updateMany\(\{(?:.|\n)*?      await tx\.transaction\.create\(\{\n(?:.|\n)*?      \}\);\n", s)
new = '''      const stock = await tx.award.updateMany({
        where: { id: award.id, stock: { gt: 0 } },
        data: { stock: { decrement: 1 } },
      });
      if (stock.count === 0) throw new OutOfStockError();

      const redemption = await tx.redemption.create({
        data: { userId: user.id, awardId: award.id, price: award.price, code: code(), status: "ISSUED" },
      });

      await spendPoints(tx, {
        userId: user.id,
        amount: award.price,
        comment: `Обмен на награду: ${award.title}`,
        redemptionId: redemption.id,
      });
'''
if old:
    s = s[:old.start()] + new + s[old.end():]
    s = s.replace("if (error instanceof NotEnoughError) redirect", "if (error instanceof NotEnoughPointsError) redirect")
    s = s.replace("class NotEnoughError extends Error {}\n", "")
    io.open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("awards: spendPoints")

# actions/tasks.ts -> accrueForApplication / chargePenalty
p = base + r"\app\actions\tasks.ts"
s = io.open(p, encoding="utf-8").read()
s = s.replace('import { rateLimit } from "@/lib/rate-limit";',
              'import { rateLimit } from "@/lib/rate-limit";\nimport { AlreadyProcessedError, accrueForApplication, chargePenalty } from "@/lib/services/points";')

# complete: заменить тело транзакции на сервис
complete_old = re.search(r"  try \{\n    await prisma\.\$transaction\(async \(tx\) => \{\n(?:.|\n)*?    \}\);\n  \} catch \(error\) \{\n    if \(error instanceof AlreadyRewardedError\) redirect\(`/tasks/\$\{app\.taskId\}\?error=already-reviewed`\);\n    throw error;\n  \}\n", s)
if complete_old:
    complete_new = '''  try {
    await prisma.$transaction(async (tx) => {
      await accrueForApplication(tx, {
        applicationId,
        points,
        actorId: user.id,
        levelName: levelForWith(app.student.totalEarned + points, levels).name,
        note: note ?? app.note,
        classSnapshot,
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "TASK_COMPLETED",
          entity: "TaskApplication",
          entityId: applicationId,
          meta: { points, studentId: app.studentId, classSnapshot },
        },
      });
    });
  } catch (error) {
    if (error instanceof AlreadyProcessedError) redirect(`/tasks/${app.taskId}?error=already-reviewed`);
    throw error;
  }
'''
    s = s[:complete_old.start()] + complete_new + s[complete_old.end():]
    print("tasks: accrueForApplication")

# no-show: заменить на chargePenalty
noshow_old = re.search(r"  try \{\n    await prisma\.\$transaction\(async \(tx\) => \{\n      const moved = await tx\.taskApplication\.updateMany\(\{\n(?:.|\n)*?    \}\);\n  \} catch \(error\) \{\n    if \(error instanceof AlreadyRewardedError\) redirect\(`/tasks/\$\{app\.taskId\}\?error=already-decided`\);\n    throw error;\n  \}\n", s)
if noshow_old:
    noshow_new = '''  try {
    await prisma.$transaction(async (tx) => {
      const moved = await tx.taskApplication.updateMany({
        where: { id: applicationId, status: { in: ["APPROVED", "SUBMITTED"] } },
        data: { status: "NO_SHOW", penalty, penaltyAt: new Date(), decidedAt: new Date(), decidedById: user.id },
      });
      if (moved.count === 0) throw new AlreadyProcessedError("already decided");

      const { charged } = await chargePenalty(tx, {
        applicationId,
        userId: app.studentId,
        penalty,
        actorId: user.id,
        title: app.task.title,
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "TASK_NO_SHOW",
          entity: "TaskApplication",
          entityId: applicationId,
          meta: { penalty, charged, studentId: app.studentId },
        },
      });
    });
  } catch (error) {
    if (error instanceof AlreadyProcessedError) redirect(`/tasks/${app.taskId}?error=already-decided`);
    throw error;
  }
'''
    s = s[:noshow_old.start()] + noshow_new + s[noshow_old.end():]
    print("tasks: chargePenalty")
    s = s.replace("class AlreadyRewardedError extends Error {}", "class AlreadyRewardedError extends Error {}")

io.open(p, "w", encoding="utf-8", newline="\n").write(s)