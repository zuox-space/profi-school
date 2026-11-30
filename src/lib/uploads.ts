import "server-only";
import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";

const ALLOWED = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/gif", "gif"],
]);

const MAX_BYTES = 3 * 1024 * 1024;

/**
 * Каталог публичных картинок. Лежит ВНЕ public, чтобы файлы, загруженные
 * после сборки образа, отдавались нашим роутом /api/files — Next в standalone
 * раздаёт только те файлы public, что были в образе.
 * Каталог можно переопределить переменной UPLOAD_DIR (например, на volume).
 */
export function uploadsDir(): string {
  return process.env.UPLOAD_DIR || path.join(process.cwd(), "storage", "uploads");
}

/** Старое место (public/uploads) — нужно, чтобы продолжать отдавать демо-файлы. */
export function legacyUploadsDir(): string {
  return path.join(process.cwd(), "public", "uploads");
}

/** Сохраняет загруженное изображение и возвращает URL через /api/files. */
export async function saveUploadedImage(file: File): Promise<string | null> {
  if (!file || file.size === 0) return null;
  if (file.size > MAX_BYTES) return null;

  const ext = ALLOWED.get(file.type);
  if (!ext) return null;

  const buffer = Buffer.from(await file.arrayBuffer());
  const name = `${randomUUID()}.${ext}`;
  const dir = uploadsDir();

  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), buffer);

  return `/api/files/${name}`;
}

/**
 * Фото-подтверждение выполнения: кладём ВНЕ public, чтобы файл нельзя было
 * открыть без сессии. Отдаётся через /api/proofs/[name] с проверкой прав.
 */
export async function saveProofImage(file: File): Promise<string | null> {
  if (!file || file.size === 0) return null;
  if (file.size > 6 * 1024 * 1024) return null;

  const ext = ALLOWED.get(file.type);
  if (!ext) return null;

  const buffer = Buffer.from(await file.arrayBuffer());
  const name = `${randomUUID()}.${ext}`;
  const dir = path.join(process.cwd(), "storage", "proofs");

  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), buffer);

  return `/api/proofs/${name}`;
}
