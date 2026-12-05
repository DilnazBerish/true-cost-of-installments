// Ограничение запросов к ИИ — чтобы чужие люди или скрипты не израсходовали квоту ключа Gemini.
// Работает как турникет: запоминает, когда с какого адреса (IP) приходили запросы,
// и не пускает дальше, если запросов слишком много.
//
// Важно: счётчики живут в памяти сервера. На Vercel сервер может запускаться в нескольких
// копиях и иногда перезапускаться — тогда у каждой копии свой счётчик. Это «первая линия защиты»;
// вторая — лимиты в Google AI Studio и правило Firewall на Vercel (см. README).

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export type RateLimitOptions = {
  perMinute: number; // сколько запросов с одного адреса за минуту
  perDay: number; // сколько запросов с одного адреса за сутки
  globalPerDay: number; // сколько запросов всего за сутки (со всех адресов вместе)
  maxKeys?: number; // сколько адресов помнить одновременно (чтобы не переполнить память)
};

export type RateLimitResult =
  | { ok: true }
  | { ok: false; scope: "minute" | "day" | "global"; retryAfterSec: number };

export function createRateLimiter({ perMinute, perDay, globalPerDay, maxKeys = 10_000 }: RateLimitOptions) {
  const hits = new Map<string, number[]>(); // адрес → время запросов за последние сутки
  let globalHits: number[] = [];

  const retryAfter = (oldest: number, windowMs: number, now: number) =>
    Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));

  /** Можно ли пропустить ещё один запрос с этого адреса? Если да — запрос засчитывается. */
  function check(key: string, now: number = Date.now()): RateLimitResult {
    globalHits = globalHits.filter((t) => now - t < DAY);
    const list = (hits.get(key) ?? []).filter((t) => now - t < DAY);

    const lastMinute = list.filter((t) => now - t < MINUTE);
    if (lastMinute.length >= perMinute) {
      return { ok: false, scope: "minute", retryAfterSec: retryAfter(lastMinute[0], MINUTE, now) };
    }
    if (list.length >= perDay) {
      return { ok: false, scope: "day", retryAfterSec: retryAfter(list[0], DAY, now) };
    }
    if (globalHits.length >= globalPerDay) {
      return { ok: false, scope: "global", retryAfterSec: retryAfter(globalHits[0], DAY, now) };
    }

    list.push(now);
    globalHits.push(now);
    hits.delete(key); // переставляем адрес в конец списка — он «самый свежий»
    hits.set(key, list);
    if (hits.size > maxKeys) {
      hits.delete(hits.keys().next().value as string); // забываем самый давний адрес
    }
    return { ok: true };
  }

  return { check };
}

/**
 * Адрес (IP) того, кто прислал запрос. На Vercel его кладёт в заголовок x-forwarded-for сам Vercel.
 * Если адреса нет (например, в тестах) — все такие запросы считаются как один адрес «unknown».
 */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || request.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * Запрос пришёл с нашего же сайта? Браузер сам добавляет заголовок Origin («откуда я»).
 * Чужие сайты и простые скрипты без этого заголовка получают отказ.
 * (Опытный человек может подделать заголовок — поэтому есть ещё и лимит по адресу.)
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
