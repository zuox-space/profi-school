import { createHmac, timingSafeEqual } from "crypto";

/** Данные пользователя из initData мини-приложения MAX. */
export type MaxUser = {
  id: number;
  firstName: string;
  lastName?: string;
  username?: string;
  languageCode?: string;
};

export type MaxInitResult =
  | { ok: true; user: MaxUser; authDate: number; startParam?: string }
  | { ok: false; reason: string };

export const MAX_BRIDGE_URL = "https://st.max.ru/js/max-web-app.js";

/** initData живёт час — как рекомендует документация MAX. */
const MAX_AGE_SEC = 60 * 60;

/**
 * Проверка подписи initData по алгоритму MAX:
 * secret = HMAC-SHA256(key="WebAppData", msg=botToken)
 * signature = hex(HMAC-SHA256(key=secret, msg=launchParams))
 * где launchParams — отсортированные key=value без hash, через \n.
 */
export function validateMaxInitData(initData: string, botToken: string): MaxInitResult {
  if (!initData) return { ok: false, reason: "empty" };
  if (!botToken) return { ok: false, reason: "no_token" };

  const params = new URLSearchParams(initData);
  const entries = [...params.entries()];

  const hashes = entries.filter(([k]) => k === "hash");
  if (hashes.length !== 1) return { ok: false, reason: "hash" };
  const hash = hashes[0][1];

  const launchParams = entries
    .filter(([k]) => k !== "hash")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");

  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const signature = createHmac("sha256", secret).update(launchParams).digest("hex");

  const a = Buffer.from(signature, "utf8");
  const b = Buffer.from(hash, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, reason: "signature" };

  const authDate = Number(params.get("auth_date") || 0);
  if (!authDate || Math.abs(Date.now() / 1000 - authDate) > MAX_AGE_SEC) {
    return { ok: false, reason: "expired" };
  }

  const rawUser = params.get("user");
  if (!rawUser) return { ok: false, reason: "no_user" };

  let parsed: { id?: number; first_name?: string; last_name?: string; username?: string; language_code?: string };
  try {
    parsed = JSON.parse(rawUser);
  } catch {
    return { ok: false, reason: "bad_user" };
  }

  if (!parsed.id) return { ok: false, reason: "bad_user" };

  return {
    ok: true,
    user: {
      id: Number(parsed.id),
      firstName: parsed.first_name || "",
      lastName: parsed.last_name || "",
      username: parsed.username,
      languageCode: parsed.language_code,
    },
    authDate,
    startParam: params.get("start_param") || undefined,
  };
}

/** Подпись для тестов: собирает initData так, как это делает клиент MAX. */
export function signMaxInitData(
  botToken: string,
  payload: { user: MaxUser; authDate?: number; queryId?: string; startParam?: string },
): string {
  const authDate = payload.authDate ?? Math.floor(Date.now() / 1000);
  const user = JSON.stringify({
    id: payload.user.id,
    first_name: payload.user.firstName,
    last_name: payload.user.lastName ?? "",
    username: payload.user.username ?? null,
    language_code: payload.user.languageCode ?? "ru",
    photo_url: null,
  });

  const entries: [string, string][] = [
    ["auth_date", String(authDate)],
    ["query_id", payload.queryId ?? `q-${authDate}`],
    ["user", user],
  ];
  if (payload.startParam) entries.push(["start_param", payload.startParam]);

  const launchParams = [...entries]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");

  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const hash = createHmac("sha256", secret).update(launchParams).digest("hex");

  const search = new URLSearchParams(entries);
  search.set("hash", hash);
  return search.toString();
}
