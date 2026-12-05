// Автоматическая проверка расчётов. Запуск: npm test
// Каждый test(...) — одна проверка. expect(А).toBe(Б) значит «А должно быть равно Б».

import { describe, expect, test } from "vitest";
import { calculateOffer, formatPercent, parseNumber, type OfferInput } from "./calc";
import { evaluateDraft, emptyDraft } from "./offerDraft";

// ---------- 5 тестовых случаев из Test Plan (посчитаны вручную) ----------
// Суммы должны совпадать до 1 ₸, ставка — до 0,1% (так, как её видит пользователь).

const testCases = [
  // #, цена,  взнос, мес., платёж, разовая, в месяц, итого,  переплата, ставка
  [1, 770700, 0, 12, 64225, 0, 0, 770700, 0, "0,0%"],
  [2, 849990, 0, 24, 35417, 0, 0, 850008, 18, "0,0%"],
  [3, 770700, 0, 6, 143017, 0, 0, 858102, 87402, "45,2%"],
  [4, 600000, 0, 12, 50000, 0, 0, 600000, 0, "0,0%"],
  [5, 600000, 0, 12, 50000, 10000, 1500, 628000, 28000, "9,0%"],
] as const;

describe("5 тестовых случаев (формулы)", () => {
  test.each(testCases)(
    "случай %i",
    (_n, price, downPayment, months, monthlyPayment, oneOffFee, monthlyFee, total, overpayment, rate) => {
      const input: OfferInput = {
        price,
        downPayment,
        months,
        mode: "payment",
        monthlyPayment,
        annualRate: 0,
        oneOffFee,
        monthlyFee,
      };
      const result = calculateOffer(input);

      expect(result.totalCost).toBe(total);
      expect(result.overpayment).toBe(overpayment);
      expect(result.effectiveRate).not.toBeNull();
      expect(formatPercent(result.effectiveRate!)).toBe(rate);
    },
  );
});

// Те же случаи, но так, как их вводит человек в форму: текстом, с пробелами, нули в комиссиях.
// Это проверяет весь путь «текст в поле → число → расчёт».
describe("5 тестовых случаев (как ввод в форму)", () => {
  test.each(testCases)(
    "случай %i",
    (_n, price, downPayment, months, monthlyPayment, oneOffFee, monthlyFee, total, overpayment, rate) => {
      const withSpaces = (n: number) => new Intl.NumberFormat("ru-RU").format(n); // 770700 → «770 700»
      const state = evaluateDraft({
        ...emptyDraft(1, "Тест"),
        price: withSpaces(price),
        downPayment: String(downPayment),
        months: String(months),
        monthlyPayment: String(monthlyPayment),
        oneOffFee: String(oneOffFee),
        monthlyFee: String(monthlyFee),
      });

      expect(state.status).toBe("ok");
      if (state.status !== "ok") return;
      expect(state.result.totalCost).toBe(total);
      expect(state.result.overpayment).toBe(overpayment);
      expect(formatPercent(state.result.effectiveRate!)).toBe(rate);
    },
  );
});

// ---------- Режим «Знаю ставку» ----------

describe("режим «Знаю ставку» (аннуитет)", () => {
  test("600 000 ₸ на 12 мес. под 24% годовых → платёж 56 736 ₸, реальная ставка 26,8%", () => {
    const result = calculateOffer({
      price: 600000,
      downPayment: 0,
      months: 12,
      mode: "rate",
      monthlyPayment: 0,
      annualRate: 24,
      oneOffFee: 0,
      monthlyFee: 0,
    });
    expect(result.monthlyPayment).toBe(56736);
    expect(result.totalCost).toBe(680832);
    expect(formatPercent(result.effectiveRate!)).toBe("26,8%");
  });

  test("ставка 0% → платёж = (цена − взнос) / срок", () => {
    const result = calculateOffer({
      price: 600000,
      downPayment: 120000,
      months: 12,
      mode: "rate",
      monthlyPayment: 0,
      annualRate: 0,
      oneOffFee: 0,
      monthlyFee: 0,
    });
    expect(result.monthlyPayment).toBe(40000);
    expect(result.overpayment).toBe(0);
  });
});

// ---------- Первый взнос ----------

test("первый взнос входит в итоговую стоимость и уменьшает долг", () => {
  // Цена 500 000, взнос 100 000, 10 платежей по 42 000 → итого 520 000, переплата 20 000
  const result = calculateOffer({
    price: 500000,
    downPayment: 100000,
    months: 10,
    mode: "payment",
    monthlyPayment: 42000,
    annualRate: 0,
    oneOffFee: 0,
    monthlyFee: 0,
  });
  expect(result.totalCost).toBe(520000);
  expect(result.overpayment).toBe(20000);
  expect(result.effectiveRate!).toBeGreaterThan(0);
});

// ---------- Проверка формы (тот самый найденный баг) ----------

describe("форма: незаполненные поля", () => {
  test("всё заполнено, кроме цены → просим заполнить именно цену", () => {
    const state = evaluateDraft({
      ...emptyDraft(1, "Тест"),
      downPayment: "0",
      months: "6",
      monthlyPayment: "143017",
      oneOffFee: "0",
      monthlyFee: "0",
    });
    expect(state.status).toBe("incomplete");
    if (state.status === "incomplete") expect(state.missing).toEqual(["цену"]);
  });

  test("пустая форма → просим цену, срок и платёж", () => {
    const state = evaluateDraft(emptyDraft(1, "Тест"));
    expect(state.status).toBe("incomplete");
    if (state.status === "incomplete") expect(state.missing).toEqual(["цену", "срок", "платёж в месяц"]);
  });

  test("режим ставки без ставки → просим ставку", () => {
    const state = evaluateDraft({ ...emptyDraft(1, "Тест"), mode: "rate", price: "100000", months: "12" });
    expect(state.status).toBe("incomplete");
    if (state.status === "incomplete") expect(state.missing).toEqual(["ставку банка"]);
  });

  test("взнос больше цены → ошибка в поле взноса", () => {
    const state = evaluateDraft({
      ...emptyDraft(1, "Тест"),
      price: "100000",
      downPayment: "200000",
      months: "12",
      monthlyPayment: "10000",
    });
    expect(state.status).toBe("invalid");
    if (state.status === "invalid") expect(state.errors.downPayment).toBe("Первый взнос не может быть больше цены");
  });
});

// ---------- Чтение чисел из полей ----------

describe("parseNumber: текст из поля → число", () => {
  test.each([
    ["770700", 770700],
    ["770 700", 770700],
    ["770 700", 770700], // неразрывный пробел (бывает при копировании с сайтов)
    ["770 700 ₸", 770700],
    ["18,5", 18.5],
    ["18.5", 18.5],
    ["24%", 24],
  ])("«%s» → %d", (text, expected) => {
    expect(parseNumber(text)).toBe(expected);
  });

  test("пустое поле → значение по умолчанию", () => {
    expect(parseNumber("", 0)).toBe(0);
    expect(parseNumber("   ")).toBeNaN();
  });

  test("буквы → не число", () => {
    expect(parseNumber("abc")).toBeNaN();
  });
});

// ---------- Понятные сообщения об ошибках ----------

describe("понятные сообщения при неправильном вводе", () => {
  const base = { ...emptyDraft(1, "Тест"), price: "600000", months: "12", monthlyPayment: "50000" };
  const errorsOf = (changes: Partial<typeof base>) => {
    const state = evaluateDraft({ ...base, ...changes });
    return state.status === "invalid" ? state.errors : {};
  };

  test.each([
    ["цена 0", { price: "0" }, "price", "Цена должна быть больше 0"],
    ["цена отрицательная", { price: "-5000" }, "price", "Цена должна быть больше 0"],
    ["срок 0", { months: "0" }, "months", "Срок должен быть больше 0 месяцев"],
    ["срок отрицательный", { months: "-3" }, "months", "Срок должен быть больше 0 месяцев"],
    ["срок дробный", { months: "1,5" }, "months", "Срок — целое число месяцев, например 12"],
    ["срок больше 120", { months: "200" }, "months", "Срок — не больше 120 месяцев (10 лет)"],
    ["платёж 0", { monthlyPayment: "0" }, "monthlyPayment", "Платёж должен быть больше 0"],
    ["платёж отрицательный", { monthlyPayment: "-100" }, "monthlyPayment", "Платёж должен быть больше 0"],
    ["взнос больше цены", { downPayment: "700000" }, "downPayment", "Первый взнос не может быть больше цены"],
    ["взнос равен цене", { downPayment: "600000" }, "downPayment", "Взнос равен цене — платить в рассрочку нечего"],
    ["буквы в цене", { price: "сто тысяч" }, "price", "Только цифры, без букв"],
    ["буквы в сроке", { months: "12 мес" }, "months", "Только цифры, без букв"],
    ["латиница в платеже", { monthlyPayment: "50k" }, "monthlyPayment", "Только цифры, без букв"],
    ["«1e5» — не число", { price: "1e5" }, "price", "Только цифры, без букв"],
    ["лишние знаки", { price: "600.000.000" }, "price", "Введите число, например 770 700"],
  ] as const)("%s → «%s»", (_name, changes, field, message) => {
    expect(errorsOf(changes)[field]).toBe(message);
  });

  test("ваш случай: цена 0, срок 12, платёж 50 000 → сообщение у цены", () => {
    const state = evaluateDraft({ ...emptyDraft(1, "Тест"), price: "0", months: "12", monthlyPayment: "50000" });
    expect(state.status).toBe("invalid");
    if (state.status === "invalid") expect(state.errors).toEqual({ price: "Цена должна быть больше 0" });
  });

  test("правильные данные → ошибок нет", () => {
    expect(evaluateDraft(base).status).toBe("ok");
  });
});

describe("parseNumber: строгие числа", () => {
  test.each(["1e5", "0x10", "Infinity", "12abc", "--5", "1.2.3"])("«%s» → не число", (text) => {
    expect(parseNumber(text)).toBeNaN();
  });
  test("минус в начале — число (ошибку «отрицательное» покажет проверка)", () => {
    expect(parseNumber("-5000")).toBe(-5000);
  });
});
