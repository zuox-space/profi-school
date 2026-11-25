export type TaskLink = { title: string; url: string };

export function parseLinks(json?: string | null): TaskLink[] {
  if (!json) return [];
  try {
    const raw = JSON.parse(json) as unknown;
    if (!Array.isArray(raw)) return [];
    return raw
      .map((x) => x as { title?: string; url?: string })
      .filter((x) => typeof x.url === "string" && /^https?:\/\//i.test(x.url))
      .map((x) => ({ title: (x.title || "").trim().slice(0, 60), url: String(x.url).slice(0, 500) }));
  } catch {
    return [];
  }
}

export function parseParallels(csv?: string | null): number[] {
  if (!csv) return [];
  return [...new Set(csv.split(",").map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n >= 1 && n <= 11))].sort((a, b) => a - b);
}