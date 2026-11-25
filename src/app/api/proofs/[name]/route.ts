import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isStaff } from "@/lib/roles";

/**
 * Отдача фото-подтверждений выполнения.
 * Файлы лежат в storage/proofs (вне public), поэтому доступ проверяется здесь:
 * сотрудник видит любое подтверждение, ученик — только своё.
 */
export async function GET(_req: Request, { params }: { params: { name: string } }) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("unauthorized", { status: 401 });

  const name = path.basename(params.name);
  if (!/^[A-Za-z0-9._-]+$/.test(name)) return new NextResponse("bad_request", { status: 400 });

  const url = `/api/proofs/${name}`;
  if (!isStaff(user.role)) {
    const own = await prisma.taskApplication.findFirst({
      where: { studentId: user.id, proofUrl: url },
      select: { id: true },
    });
    if (!own) return new NextResponse("forbidden", { status: 403 });
  }

  const ext = path.extname(name).toLowerCase();
  const type =
    ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : ext === ".gif" ? "image/gif" : "image/jpeg";

  try {
    const file = await readFile(path.join(process.cwd(), "storage", "proofs", name));
    return new NextResponse(file, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `inline; filename="${name}"`,
      },
    });
  } catch {
    return new NextResponse("not_found", { status: 404 });
  }
}
