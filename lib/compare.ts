// Сравнение нескольких посчитанных предложений: какое дешевле всего, где меньше ставка и переплата.
// Только логика, без интерфейса — поэтому её легко проверять тестами.

import type { OfferInput, OfferResult } from "./calc";

export type CalculatedOffer = {
  id: number;
  name: string;
  input: OfferInput;
  result: OfferResult;
};

export type Comparison = {
  cheapestIds: number[]; // самая маленькая итоговая стоимость (может быть несколько, если суммы равны)
  lowestOverpaymentIds: number[]; // самая маленькая переплата
  lowestRateIds: number[]; // самая низкая реальная ставка
  savings: number | null; // насколько самое дешёвое дешевле следующего по цене, ₸ (null — если все равны)
  maxRate: number; // самая высокая ставка — нужна, чтобы нарисовать полоски
};

// Ставки, которые на экране выглядят одинаково (например 0,0% и 0,002%), считаем равными
const RATE_TOLERANCE = 0.05;

export function compareOffers(offers: CalculatedOffer[]): Comparison {
  const totals = offers.map((o) => o.result.totalCost);
  const minTotal = Math.min(...totals);
  const cheapestIds = offers.filter((o) => o.result.totalCost === minTotal).map((o) => o.id);

  const minOverpayment = Math.min(...offers.map((o) => o.result.overpayment));
  const lowestOverpaymentIds = offers.filter((o) => o.result.overpayment === minOverpayment).map((o) => o.id);

  // У предложения без долга (взнос = цена) ставки нет — его в сравнении ставок не учитываем
  const withRate = offers.filter((o) => o.result.effectiveRate !== null);
  const minRate = withRate.length > 0 ? Math.min(...withRate.map((o) => o.result.effectiveRate!)) : null;
  const lowestRateIds =
    minRate === null ? [] : withRate.filter((o) => o.result.effectiveRate! - minRate <= RATE_TOLERANCE).map((o) => o.id);

  const otherTotals = totals.filter((t) => t > minTotal);
  const savings = otherTotals.length > 0 ? Math.min(...otherTotals) - minTotal : null;

  const maxRate = Math.max(0, ...withRate.map((o) => o.result.effectiveRate!));

  return { cheapestIds, lowestOverpaymentIds, lowestRateIds, savings, maxRate };
}
