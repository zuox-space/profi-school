"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { isStaff } from "@/lib/roles";
import { rateLimit } from "@/lib/rate-limit";

/** Уведомление сотрудникам/ученику. */
export async function notify(userId: string, type: string, title: string, body: string, link?: string) {
  await prisma.notification.create({ data: { userId, type, title, body, link } });
}

export async function markNotificationsReadAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") || "");
  await prisma.notification.updateMany({
    where: id ? { id, userId: user.id } : { userId: user.id, readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/notifications");
}

/** Открыть обращение в поддержку (создаётся при первом сообщении). */
async function threadFor(userId: string) {
  const existing = await prisma.supportThread.findFirst({ where: { userId }, orderBy: { updatedAt: "desc" } });
  if (existing) return existing;
  return prisma.supportThread.create({ data: { userId } });
}

export async function sendSupportMessageAction(formData: FormData) {
  const user = await requireUser();
  if (!rateLimit(`chat:${user.id}`, 12, 60_000).ok) {
    redirect(isStaff(user.role) ? "/admin/support?error=rate-limited" : "/support?error=rate-limited");
  }
  const text = String(formData.get("text") || "").trim().slice(0, 1000);
  if (!text) redirect(isStaff(user.role) ? "/admin/support?error=empty" : "/support?error=empty");

  const staff = isStaff(user.role);
  const threadId = String(formData.get("threadId") || "");
  const thread = staff && threadId
    ? await prisma.supportThread.findUnique({ where: { id: threadId } })
    : await threadFor(user.id);

  if (!thread) redirect("/admin/support?error=not-found");

  await prisma.supportMessage.create({
    data: { threadId: thread.id, authorId: user.id, text, fromStaff: staff, readAt: staff ? null : new Date() },
  });
  await prisma.supportThread.update({ where: { id: thread.id }, data: { updatedAt: new Date() } });

  if (staff) {
    await notify(thread.userId, "SUPPORT", "Ответ поддержки", text.slice(0, 140), "/support");
  } else {
    const staffUsers = await prisma.user.findMany({ where: { role: { in: ["CURATOR", "ADMIN"] }, status: "ACTIVE" }, select: { id: true } });
    if (staffUsers.length > 0) {
      await prisma.notification.createMany({
        data: staffUsers.map((s) => ({
          userId: s.id,
          type: "SUPPORT",
          title: "Новое сообщение в поддержку",
          body: `${user.fullName}: ${text.slice(0, 120)}`,
          link: `/admin/support?thread=${thread.id}`,
        })),
      });
    }
  }

  revalidatePath("/support");
  revalidatePath("/admin/support");
  redirect(staff ? `/admin/support?thread=${thread.id}` : "/support");
}

export async function markSupportReadAction(formData: FormData) {
  const user = await requireUser();
  const threadId = String(formData.get("threadId") || "");
  if (!threadId) return;
  await prisma.supportMessage.updateMany({
    where: { threadId, fromStaff: !isStaff(user.role), readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/support");
  revalidatePath("/admin/support");
}
