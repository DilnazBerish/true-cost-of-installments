// Проверка запасной модели Gemini — без настоящих запросов в Google.
// Вместо Gemini подставляем «заглушку», которая отвечает так, как мы скажем.

import { beforeEach, describe, expect, test, vi } from "vitest";

const generateContent = vi.fn();

vi.mock("server-only", () => ({})); // в тестах защита «только сервер» не нужна
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
  ThinkingLevel: { LOW: "LOW" },
}));

const { explainWithGemini } = await import("./gemini");
const { parseExplainRequest } = await import("./explain");

const parsed = parseExplainRequest({
  offers: [
    { name: "A", input: { price: 600000, downPayment: 0, months: 12, mode: "payment", monthlyPayment: 50000, annualRate: 0, oneOffFee: 0, monthlyFee: 0 } },
    { name: "B", input: { price: 600000, downPayment: 0, months: 12, mode: "payment", monthlyPayment: 50000, annualRate: 0, oneOffFee: 10000, monthlyFee: 1500 } },
  ],
});
if (!parsed.ok) throw new Error("запрос должен быть правильным");
const offers = parsed.offers;

const goodAnswer = {
  text: JSON.stringify({
    verdict: "A дешевле.",
    cards: [{ title: "Итог", text: "A — 600 000 ₸." }],
    questions: ["Есть ли комиссии?"],
  }),
};
const apiError = (status: number) => Object.assign(new Error(`ошибка ${status}`), { status });

describe("запасная модель Gemini", () => {
  beforeEach(() => {
    generateContent.mockReset();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    process.env.GEMINI_MODEL = "main-model";
    process.env.GEMINI_FALLBACK_MODEL = "backup-model";
  });

  test("основная модель ответила → запасная не нужна", async () => {
    generateContent.mockResolvedValueOnce(goodAnswer);
    const result = await explainWithGemini(offers);
    expect(result.verdict).toBe("A дешевле.");
    expect(generateContent).toHaveBeenCalledTimes(1);
    expect(generateContent.mock.calls[0][0].model).toBe("main-model");
  });

  test("основная перегружена (503) → отвечает запасная", async () => {
    generateContent.mockRejectedValueOnce(apiError(503)).mockResolvedValueOnce(goodAnswer);
    const result = await explainWithGemini(offers);
    expect(result.verdict).toBe("A дешевле.");
    expect(generateContent).toHaveBeenCalledTimes(2);
    expect(generateContent.mock.calls[1][0].model).toBe("backup-model");
  });

  test("слишком много запросов (429) → тоже пробуем запасную", async () => {
    generateContent.mockRejectedValueOnce(apiError(429)).mockResolvedValueOnce(goodAnswer);
    await explainWithGemini(offers);
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  test("основная не успела (504) → отвечает запасная", async () => {
    generateContent.mockRejectedValueOnce(apiError(504)).mockResolvedValueOnce(goodAnswer);
    await explainWithGemini(offers);
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  test("основная ответила не по форме → отвечает запасная", async () => {
    generateContent.mockResolvedValueOnce({ text: "не JSON" }).mockResolvedValueOnce(goodAnswer);
    const result = await explainWithGemini(offers);
    expect(result.verdict).toBe("A дешевле.");
  });

  test("у основной модели ждём не больше 15 секунд", async () => {
    generateContent.mockResolvedValueOnce(goodAnswer);
    await explainWithGemini(offers);
    expect(generateContent.mock.calls[0][0].config.httpOptions.timeout).toBe(15_000);
  });

  test("обе модели перегружены → ошибка (на экране будет запасной текст)", async () => {
    generateContent.mockRejectedValue(apiError(503));
    await expect(explainWithGemini(offers)).rejects.toThrow();
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  test("обе ответили не по форме → ошибка", async () => {
    generateContent.mockResolvedValue({ text: "не JSON" });
    await expect(explainWithGemini(offers)).rejects.toThrow("не по форме");
  });

  test("в Gemini уходят готовые цифры и наша инструкция", async () => {
    generateContent.mockResolvedValueOnce(goodAnswer);
    await explainWithGemini(offers);
    const request = generateContent.mock.calls[0][0];
    expect(request.contents).toContain("628 000 ₸");
    expect(request.config.systemInstruction).toContain("НЕ СЧИТАЙ НИЧЕГО САМ");
    expect(request.config.responseMimeType).toBe("application/json");
  });
});
