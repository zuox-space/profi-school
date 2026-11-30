import { NextResponse } from "next/server";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { legacyUploadsDir, uploadsDir } from "@/lib/uploads";

export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

/**
 * Публичные картинки (награды, аватары, персонажи уровней).
 * Отдаём с диска, а не статикой public: в Docker-сборке файлы появляются
 * уже после сборки образа (volume), и Next их не видит.
 */
export async function GET(_req: Request, { params }: { params: { name: string } }) {
  const name = path.basename(params.name);
  if (!/^[A-Za-z0-9._-]+$/.test(name)) return new NextResponse("bad_request", { status: 400 });

  const candidates = [path.join(uploadsDir(), name), path.join(legacyUploadsDir(), name)];

  for (const file of candidates) {
    try {
      const info = await stat(file);
      if (!info.isFile()) continue;
      const buffer = await readFile(file);
      return new NextResponse(buffer, {
        headers: {
          "Content-Type": TYPES[path.extname(name).toLowerCase()] || "application/octet-stream",
          "Content-Length": String(info.size),
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    } catch {
      continue;
    }
  }

  return new NextResponse("not_found", { status: 404 });
}
