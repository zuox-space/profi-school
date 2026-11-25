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
 * Сохраняет загруженное изображение в public/uploads и возвращает публичный URL.
 * Ограничения: только картинки до 3 МБ. Для продакшена с S3 этот модуль меняется
 * на загрузку в объектное хранилище — интерфейс функции остаётся тем же.
 */
export async function saveUploadedImage(file: File): Promise<string | null> {
  if (!file || file.size === 0) return null;
  if (file.size > MAX_BYTES) return null;

  const ext = ALLOWED.get(file.type);
  if (!ext) return null;

  const buffer = Buffer.from(await file.arrayBuffer());
  const name = `${randomUUID()}.${ext}`;
  const dir = path.join(process.cwd(), "public", "uploads");

  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), buffer);

  return `/uploads/${name}`;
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
