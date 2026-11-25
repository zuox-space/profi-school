/** Классы школы: 1–11 с буквой, например «5А», «10Б», «8А». */
const CLASS_RE = /^(1[0-1]|[1-9])\s*([А-ЯЁ])$/;

/**
 * Приводит класс к каноническому виду: «10 а», «10А », «10-А», «10 класс» → «10А».
 * Возвращает null, если формат не распознан.
 */
export function normalizeClassName(input: string | null | undefined): string | null {
  if (!input) return null;
  const cleaned = String(input)
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/[«»"'`]/g, "")
    .replace(/^(КЛАСС|КЛ\.?)/, "")
    .replace(/(КЛАСС|КЛ\.?)$/, "")
    .replace(/[-–—_.]/g, "")
    .replace(/Ё/g, "Е");

  if (!cleaned) return null;

  const withLetter = cleaned.match(/^(\d{1,2})([А-Я])$/);
  if (withLetter) {
    const num = Number(withLetter[1]);
    if (num >= 1 && num <= 11) return `${num}${withLetter[2]}`;
    return null;
  }

  // только число — считаем, что буква не указана, и не принимаем
  return null;
}

/** Проверка формата класса для формы регистрации и админки. */
export function isValidClassName(input: string): boolean {
  return normalizeClassName(input) !== null;
}

/** Человекочитаемый класс: «10А» → «10 «А»». */
export function formatClassName(className: string | null | undefined): string {
  if (!className) return "—";
  const m = String(className).match(/^(\d{1,2})([А-Я])$/);
  return m ? `${m[1]} «${m[2]}»` : className;
}

/** Класс для сортировки: 5А < 5Б < 10А (по числу, затем по букве). */
export function classSortKey(className: string | null | undefined): string {
  if (!className) return "99Я";
  const m = String(className).match(/^(\d{1,2})([А-Я])$/);
  if (!m) return `99${className}`;
  return `${m[1].padStart(2, "0")}${m[2]}`;
}

/** Все валидные классы школы — для подсказок в форме. */
export function classOptions(): string[] {
  const letters = ["А", "Б", "В", "Г", "Д", "Е"];
  const out: string[] = [];
  for (let n = 1; n <= 11; n++) for (const l of letters) out.push(`${n}${l}`);
  return out;
}
