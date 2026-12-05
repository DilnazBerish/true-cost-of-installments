// Вызов Gemini. Этот файл работает ТОЛЬКО на сервере.
// Строка import "server-only" — защита: если этот файл случайно подключить в браузерный код,
// сборка сломается с ошибкой, и ключ не утечёт в браузер.
import "server-only";

import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import type { CalculatedOffer } from "./compare";
import { EXPLANATION_SCHEMA, SYSTEM_INSTRUCTION, buildPrompt, parseExplanation, type Explanation } from "./explain";

// Модели можно поменять в .env.local (GEMINI_MODEL, GEMINI_FALLBACK_MODEL), не трогая код
// Выбор по замеру 2026-12-05: 3.7-flash — ~4,5 с и подробный текст; 3.5-flash-lite — ~1,3 с, суше, но все числа верны.
// (3.8-flash отвечал 7–30+ с и часто не успевал.)
const DEFAULT_MODEL = "gemini-3.7-flash";
const DEFAULT_FALLBACK_MODEL = "gemini-3.5-flash-lite"; // запасная: быстрая, со своим лимитом запросов
const PRIMARY_TIMEOUT_MS = 15_000; // основная модель: ждём до 15 с, потом — запасная
const FALLBACK_TIMEOUT_MS = 15_000;

/** Ключ задан? (Без ключа маршрут честно отвечает «ИИ не подключён».) */
export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

/**
 * Просит Gemini объяснить уже посчитанные цифры.
 * Если основная модель не ответила (перегружена, лимит запросов, не успела за 15 с, ответ не по форме) —
 * сразу одна попытка с запасной моделью. Худший случай — около 30 секунд, обычно 2–6 секунд.
 */
export async function explainWithGemini(offers: CalculatedOffer[]): Promise<Explanation> {
  const primary = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const fallback = process.env.GEMINI_FALLBACK_MODEL || DEFAULT_FALLBACK_MODEL;
  try {
    return await askGemini(offers, primary, PRIMARY_TIMEOUT_MS);
  } catch (error) {
    const status = (error as { status?: number }).status ?? "нет ответа";
    console.warn(`[api/explain] ${primary}: ошибка ${status}, пробую запасную модель ${fallback}`);
    return await askGemini(offers, fallback, FALLBACK_TIMEOUT_MS);
  }
}

/** Один запрос к одной модели Gemini. Бросает ошибку, если что-то пошло не так. */
async function askGemini(offers: CalculatedOffer[], model: string, timeoutMs: number): Promise<Explanation> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  const response = await ai.models.generateContent({
    model,
    contents: buildPrompt(offers),
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseJsonSchema: EXPLANATION_SCHEMA,
      temperature: 0.3, // поменьше «фантазии»
      // Задача простая (объяснить готовые цифры) — просим модель «думать» поменьше
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      httpOptions: { timeout: timeoutMs },
    },
  });

  const explanation = parseExplanation(response.text);
  if (!explanation) throw new Error("Gemini вернул ответ не по форме");
  return explanation;
}
