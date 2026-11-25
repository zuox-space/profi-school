import io, re, sys
path = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src\app\actions\tasks.ts"
s = io.open(path, encoding="utf-8").read()

complete_new = '''export async function completeApplicationAction(formData: FormData) {
  const user = await manager();
  const applicationId = String(formData.get("applicationId") || "");
  const note = String(formData.get("note") || "").trim().slice(0, 500) || null;

  const app = await prisma.taskApplication.findUnique({
    where: { id: applicationId },
    include: { task: true, student: true },
  });
  if (!app) redirect("/tasks?error=not-found");
  if (app.status === "COMPLETED") redirect(`/tasks/${app.taskId}?error=already-reviewed`);
  if (app.status !== "APPROVED" && app.status !== "SUBMITTED") redirect(`/tasks/${app.taskId}?error=not-assigned`);
  if (app.task.photoPolicy === "REQUIRED" && !app.proofUrl) {
    redirect(`/tasks/${app.taskId}?error=proof-needed`);
  }

  const completedAt = new Date();
  const classSnapshot = app.student.className ?? null;
  const points = app.task.points;
  const levels = await getLevels();

  try {
    await prisma.$transaction(async (tx) => {
      // Переход статуса атомарный: второй параллельный запрос получит count = 0
      // и не сможет начислить курпоинты повторно.
      const moved = await tx.taskApplication.updateMany({
        where: { id: applicationId, status: { in: ["APPROVED", "SUBMITTED"] } },
        data: { status: "COMPLETED", completedAt, classSnapshot, note: note ?? app.note },
      });
      if (moved.count === 0) throw new AlreadyRewardedError();

      const student = await tx.user.update({
        where: { id: app.studentId },
        data: { balance: { increment: points }, totalEarned: { increment: points } },
        select: { balance: true, totalEarned: true },
      });

      const levelName = levelForWith(student.totalEarned, levels).name;
      if (levelName !== app.student.level) {
        await tx.user.update({ where: { id: app.studentId }, data: { level: levelName } });
      }

      await tx.transaction.create({
        data: {
          userId: app.studentId,
          type: "ACCRUAL",
          amount: points,
          balanceAfter: student.balance,
          comment: `Задание выполнено: ${app.task.title}`,
          applicationId,
          createdById: user.id,
        },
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
    if (error instanceof AlreadyRewardedError) redirect(`/tasks/${app.taskId}?error=already-reviewed`);
    throw error;
  }

  await prisma.taskMessage.create({
    data: {
      applicationId,
      authorId: user.id,
      text: `Задание засчитано. Начислено ${points} КП. Спасибо!`,
    },
  });

  revalidatePath(`/tasks/${app.taskId}`);
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/rating");
  redirect(`/tasks/${app.taskId}?ok=completed`);
}

'''

start_marker = "export async function completeApplicationAction"
end_marker = "export async function markNoShowAction"
start = s.index(start_marker)
end = s.index(end_marker, start)
s = s[:start] + complete_new + s[end:]

# атомарный штраф
noshow_new = '''export async function markNoShowAction(formData: FormData) {
  const user = await manager();
  const applicationId = String(formData.get("applicationId") || "");

  const app = await prisma.taskApplication.findUnique({
    where: { id: applicationId },
    include: { task: true, student: true },
  });
  if (!app) redirect("/tasks?error=not-found");
  if (app.status !== "APPROVED" && app.status !== "SUBMITTED") redirect(`/tasks/${app.taskId}?error=not-assigned`);

  const penalty = Math.max(1, Math.round(app.task.points * 0.1));

  try {
    await prisma.$transaction(async (tx) => {
      const moved = await tx.taskApplication.updateMany({
        where: { id: applicationId, status: { in: ["APPROVED", "SUBMITTED"] } },
        data: { status: "NO_SHOW", penalty, penaltyAt: new Date(), decidedAt: new Date(), decidedById: user.id },
      });
      if (moved.count === 0) throw new AlreadyRewardedError();

      // списываем не больше, чем есть: два параллельных штрафа не уведут баланс в минус
      const current = await tx.user.findUniqueOrThrow({ where: { id: app.studentId }, select: { balance: true } });
      const take = Math.min(current.balance, penalty);
      const student = take > 0
        ? await tx.user.update({ where: { id: app.studentId }, data: { balance: { decrement: take } }, select: { balance: true } })
        : current;

      await tx.transaction.create({
        data: {
          userId: app.studentId,
          type: "PENALTY",
          amount: -take,
          balanceAfter: student.balance,
          comment: `Штраф за невыполнение: ${app.task.title}`,
          applicationId,
          createdById: user.id,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "TASK_NO_SHOW",
          entity: "TaskApplication",
          entityId: applicationId,
          meta: { penalty, charged: take, studentId: app.studentId },
        },
      });
    });
  } catch (error) {
    if (error instanceof AlreadyRewardedError) redirect(`/tasks/${app.taskId}?error=already-decided`);
    throw error;
  }

  await prisma.taskMessage.create({
    data: { applicationId, authorId: user.id, text: `Отмечено, что задание не выполнено. Списано ${penalty} КП.` },
  });

  revalidatePath(`/tasks/${app.taskId}`);
  revalidatePath("/dashboard");
  redirect(`/tasks/${app.taskId}?ok=no-show`);
}

'''

start2 = s.index("export async function markNoShowAction")
# конец функции — следующий export или конец файла
m = re.search(r"\n(export async function|/\*\*)", s[start2 + 10:])
end2 = start2 + 10 + m.start() + 1 if m else len(s)
s = s[:start2] + noshow_new + s[end2:]

# класс ошибки и импорт уровней
if "class AlreadyRewardedError" not in s:
    s = s.replace(
        'import { prisma } from "@/lib/db";',
        'import { prisma } from "@/lib/db";\nimport { getLevels, levelForWith } from "@/lib/levels";\n\n/** Внутренняя ошибка: заявку уже обработал параллельный запрос. */\nclass AlreadyRewardedError extends Error {}\n',
        1,
    )

io.open(path, "w", encoding="utf-8", newline="\n").write(s)
print("complete + no-show rewritten")
