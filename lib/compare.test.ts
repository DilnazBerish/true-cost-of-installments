// Проверка сравнения предложений. Запуск: npm test

import { describe, expect, test } from "vitest";
import { calculateOffer, type OfferInput } from "./calc";
import { compareOffers, type CalculatedOffer } from "./compare";

// Помощник: собрать посчитанное предложение из нескольких чисел
function offer(id: number, price: number, months: number, monthlyPayment: number, oneOffFee = 0, monthlyFee = 0): CalculatedOffer {
  const input: OfferInput = {
    price,
    downPayment: 0,
    months,
    mode: "payment",
    monthlyPayment,
    annualRate: 0,
    oneOffFee,
    monthlyFee,
  };
  return { id, name: `Предложение ${id}`, input, result: calculateOffer(input) };
}

describe("сравнение 3 реальных предложений", () => {
  const a = offer(1, 770700, 12, 64225); // итого 770 700, 0%
  const b = offer(2, 849990, 24, 35417); // итого 850 008, ~0%
  const c = offer(3, 770700, 6, 143017); // итого 858 102, 45,2%
  const result = compareOffers([a, b, c]);

  test("дешевле всего в итоге — рассрочка на 12 мес.", () => {
    expect(result.cheapestIds).toEqual([1]);
  });

  test("экономия по сравнению со следующим: 850 008 − 770 700 = 79 308 ₸", () => {
    expect(result.savings).toBe(79308);
  });

  test("меньше всего переплата — у рассрочки на 12 мес. (0 ₸)", () => {
    expect(result.lowestOverpaymentIds).toEqual([1]);
  });

  test("0,0% и 0,002% считаются одинаково низкой ставкой", () => {
    expect(result.lowestRateIds).toEqual([1, 2]);
  });

  test("самая высокая ставка — 45,2% (для полосок)", () => {
    expect(result.maxRate).toBeCloseTo(45.23, 1);
  });
});

test("тесты 4 и 5: без комиссий дешевле на 28 000 ₸", () => {
  const result = compareOffers([offer(4, 600000, 12, 50000), offer(5, 600000, 12, 50000, 10000, 1500)]);
  expect(result.cheapestIds).toEqual([4]);
  expect(result.savings).toBe(28000);
  expect(result.lowestRateIds).toEqual([4]);
});

test("одинаковые итоговые суммы → оба лучшие, экономии нет", () => {
  const result = compareOffers([offer(1, 600000, 12, 50000), offer(2, 600000, 6, 100000)]);
  expect(result.cheapestIds).toEqual([1, 2]);
  expect(result.savings).toBeNull();
});

test("меньшая переплата не всегда значит меньшую ставку", () => {
  // Как на макете: короткий кредит с маленькой переплатой, но высокой ставкой,
  // и длинная рассрочка с большей переплатой, но низкой ставкой
  const shortLoan = offer(1, 300000, 3, 106667); // переплата ~20 000 за 3 мес.
  const longPlan = offer(2, 300000, 24, 13750); // переплата 30 000 за 24 мес.
  const result = compareOffers([shortLoan, longPlan]);
  expect(result.lowestOverpaymentIds).toEqual([1]);
  expect(result.lowestRateIds).toEqual([2]);
});
