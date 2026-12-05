// Проверка подготовки данных для ИИ и разбора его ответа. Запуск: npm test

import { describe, expect, test } from "vitest";
import { buildFacts, buildPrompt, parseExplainRequest, parseExplanation, type ExplainRequestBody } from "./explain";

// Тесты 1 и 3 — так, как их присылает браузер
const body: ExplainRequestBody = {
  offers: [
    {
      name: "Рассрочка 12 мес.",
      input: { price: 770700, downPayment: 0, months: 12, mode: "payment", monthlyPayment: 64225, annualRate: 0, oneOffFee: 0, monthlyFee: 0 },
    },
    {
      name: "Кредит на 6 мес.",
      input: { price: 770700, downPayment: 0, months: 6, mode: "payment", monthlyPayment: 143017, annualRate: 0, oneOffFee: 0, monthlyFee: 0 },
    },
  ],
};

describe("проверка запроса из браузера", () => {
  test("правильный запрос → сервер сам пересчитывает цифры", () => {
    const parsed = parseExplainRequest(body);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.offers[1].result.totalCost).toBe(858102);
    expect(parsed.offers[1].result.overpayment).toBe(87402);
  });

  test("готовые итоги из браузера игнорируются — считаем только по введённым данным", () => {
    const tampered = structuredClone(body) as unknown as { offers: { result?: unknown }[] };
    tampered.offers[1].result = { totalCost: 1, overpayment: 0 }; // попытка подменить итог
    const parsed = parseExplainRequest(tampered);
    expect(parsed.ok && parsed.offers[1].result.totalCost).toBe(858102);
  });

  test("меньше 2 или больше 3 предложений → ошибка", () => {
    expect(parseExplainRequest({ offers: [body.offers[0]] }).ok).toBe(false);
    expect(parseExplainRequest({ offers: [...body.offers, ...body.offers] }).ok).toBe(false);
  });

  test("неверные данные (взнос больше цены, текст вместо числа) → ошибка", () => {
    const bad = structuredClone(body);
    bad.offers[0].input.downPayment = 999999;
    expect(parseExplainRequest(bad).ok).toBe(false);

    const notNumber = structuredClone(body) as unknown as { offers: { input: Record<string, unknown> }[] };
    notNumber.offers[0].input.price = "770700";
    expect(parseExplainRequest(notNumber).ok).toBe(false);
  });

  test("мусор вместо запроса → ошибка", () => {
    expect(parseExplainRequest(null).ok).toBe(false);
    expect(parseExplainRequest("hello").ok).toBe(false);
    expect(parseExplainRequest({}).ok).toBe(false);
  });

  test("длинное название обрезается до 40 символов, переносы строк убираются", () => {
    const long = structuredClone(body);
    long.offers[0].name = "Очень\nдлинное название ".repeat(10);
    const parsed = parseExplainRequest(long);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.offers[0].name.length).toBeLessThanOrEqual(40);
    expect(parsed.offers[0].name).not.toContain("\n");
  });

  test("пустое название → «Предложение A»", () => {
    const empty = structuredClone(body);
    empty.offers[0].name = "   ";
    const parsed = parseExplainRequest(empty);
    expect(parsed.ok && parsed.offers[0].name).toBe("Предложение A");
  });
});

describe("факты для ИИ", () => {
  const parsed = parseExplainRequest(body);
  if (!parsed.ok) throw new Error("запрос должен быть правильным");
  const facts = buildFacts(parsed.offers);

  test("числа уже отформатированы так, как их видит пользователь", () => {
    expect(facts.предложения[1].итого_заплатит).toBe("858 102 ₸");
    expect(facts.предложения[1].переплата).toBe("87 402 ₸");
    expect(facts.предложения[1].реальная_годовая_ставка).toBe("45,2%");
  });

  test("сравнение посчитано кодом", () => {
    expect(facts.сравнение.дешевле_всего_в_итоге).toEqual(["Рассрочка 12 мес."]);
    expect(facts.сравнение.на_сколько_дешевле_следующего).toBe("87 402 ₸");
  });

  test("в промпт попадают готовые цифры", () => {
    const prompt = buildPrompt(parsed.offers);
    expect(prompt).toContain("858 102 ₸");
    expect(prompt).toContain("45,2%");
  });
});

describe("разбор ответа ИИ", () => {
  const good = {
    verdict: "Рассрочка на 12 мес. дешевле.",
    cards: [
      { title: "Итог", text: "Вы заплатите 770 700 ₸." },
      { title: "Ставка", text: "У кредита 45,2%." },
    ],
    questions: ["Есть ли комиссии?", "Какая цена при оплате сразу?", "Есть ли страховка?"],
  };

  test("правильный JSON → объяснение", () => {
    expect(parseExplanation(JSON.stringify(good))).toEqual(good);
  });

  test("не JSON или пустой ответ → null (покажем запасной текст)", () => {
    expect(parseExplanation("Извините, я не могу")).toBeNull();
    expect(parseExplanation("")).toBeNull();
    expect(parseExplanation(undefined)).toBeNull();
  });

  test("не хватает полей → null", () => {
    expect(parseExplanation(JSON.stringify({ verdict: "ок" }))).toBeNull();
    expect(parseExplanation(JSON.stringify({ ...good, cards: [] }))).toBeNull();
  });

  test("лишние карточки и вопросы обрезаются", () => {
    const many = { ...good, cards: Array(6).fill(good.cards[0]), questions: Array(9).fill("Вопрос?") };
    const parsed = parseExplanation(JSON.stringify(many));
    expect(parsed?.cards).toHaveLength(3);
    expect(parsed?.questions).toHaveLength(5);
  });
});
