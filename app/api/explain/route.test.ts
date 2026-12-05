// Проверка маршрута /api/explain целиком — с заглушкой вместо Gemini (настоящая квота не тратится).
import { beforeEach, describe, expect, test, vi } from "vitest";

const explainWithGemini = vi.fn();
let configured = true;
vi.mock("@/lib/gemini", () => ({
  isGeminiConfigured: () => configured,
  explainWithGemini: (...args: unknown[]) => explainWithGemini(...args),
}));

const { POST } = await import("./route");

const offers = [
  { name: "A", input: { price: 600000, downPayment: 0, months: 12, mode: "payment", monthlyPayment: 50000, annualRate: 0, oneOffFee: 0, monthlyFee: 0 } },
  { name: "B", input: { price: 600000, downPayment: 0, months: 12, mode: "payment", monthlyPayment: 52000, annualRate: 0, oneOffFee: 0, monthlyFee: 0 } },
];

function post(ip: string, { origin = "http://localhost:3000", body = JSON.stringify({ offers }) } = {}) {
  const headers: Record<string, string> = { host: "localhost:3000", "x-forwarded-for": ip, "content-type": "application/json" };
  if (origin) headers.origin = origin;
  return POST(new Request("http://localhost:3000/api/explain", { method: "POST", headers, body }));
}

describe("/api/explain", () => {
  beforeEach(() => {
    configured = true;
    explainWithGemini.mockReset().mockResolvedValue({ verdict: "ok", cards: [], questions: [] });
  });

  test("обычный запрос с нашего сайта → объяснение", async () => {
    const res = await post("10.0.0.1");
    expect(res.status).toBe(200);
    expect((await res.json()).explanation.verdict).toBe("ok");
  });

  test("чужой сайт → 403, Gemini не вызывается", async () => {
    const res = await post("10.0.0.2", { origin: "https://evil.example" });
    expect(res.status).toBe(403);
    expect(explainWithGemini).not.toHaveBeenCalled();
  });

  test("без Origin (скрипт) → 403", async () => {
    expect((await post("10.0.0.3", { origin: "" })).status).toBe(403);
  });

  test("6-й запрос за минуту → 429 с Retry-After, Gemini не вызывается", async () => {
    for (let i = 0; i < 5; i++) expect((await post("10.0.0.4")).status).toBe(200);
    const res = await post("10.0.0.4");
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect((await res.json()).error).toBe("rate_limited");
    expect(explainWithGemini).toHaveBeenCalledTimes(5);
  });

  test("неправильные данные не тратят лимит", async () => {
    for (let i = 0; i < 10; i++) expect((await post("10.0.0.5", { body: "{}" })).status).toBe(400);
    expect((await post("10.0.0.5")).status).toBe(200);
  });

  test("нет ключа → 503", async () => {
    configured = false;
    expect((await post("10.0.0.6")).status).toBe(503);
  });
});
