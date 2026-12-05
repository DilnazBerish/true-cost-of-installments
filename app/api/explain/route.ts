// Серверный маршрут POST /api/explain
// Браузер присылает введённые данные → сервер сам пересчитывает цифры → Gemini их объясняет.
// Ключ Gemini живёт только здесь, на сервере, и никогда не уходит в браузер.

import { explainWithGemini, isGeminiConfigured } from "@/lib/gemini";
import { parseExplainRequest } from "@/lib/explain";
import { clientIp, createRateLimiter, isSameOrigin } from "@/lib/rateLimit";

const MAX_BODY_BYTES = 10_000; // 3 предложения занимают меньше 1 КБ — больше нам не нужно

// Лимиты: обычному человеку хватает с запасом, а скрипт быстро упрётся в потолок
const limiter = createRateLimiter({
  perMinute: 5, // с одного адреса — не больше 5 объяснений в минуту
  perDay: 30, // и не больше 30 в сутки
  globalPerDay: 300, // всего на весь сервер — не больше 300 в сутки
});

export async function POST(request: Request) {
  // Запросы не с нашего сайта сразу отклоняем
  if (!isSameOrigin(request)) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  if (!isGeminiConfigured()) {
    return Response.json({ error: "not_configured" }, { status: 503 });
  }

  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    return Response.json({ error: "too_large" }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: "bad_request", message: "Не JSON" }, { status: 400 });
  }

  const parsed = parseExplainRequest(body);
  if (!parsed.ok) {
    return Response.json({ error: "bad_request", message: parsed.error }, { status: 400 });
  }

  // Считаем только правильные запросы — те, что действительно пошли бы в Gemini
  const limit = limiter.check(clientIp(request));
  if (!limit.ok) {
    return Response.json(
      { error: "rate_limited", scope: limit.scope, retryAfterSec: limit.retryAfterSec },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
    );
  }

  try {
    const explanation = await explainWithGemini(parsed.offers);
    return Response.json({ explanation });
  } catch (error) {
    // В журнал сервера пишем только тип ошибки — без данных пользователя и без ключа
    const status = (error as { status?: number }).status;
    const message = String((error as Error).message ?? "")
      .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[ключ скрыт]") // на всякий случай вырезаем всё, похожее на ключ
      .slice(0, 200);
    console.error("[api/explain] Gemini error:", status ?? "", message);
    return Response.json({ error: "ai_failed" }, { status: 502 });
  }
}
