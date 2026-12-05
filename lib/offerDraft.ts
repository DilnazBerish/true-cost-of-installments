// «Черновик» предложения — то, что сейчас написано в полях формы (в виде текста).
// Здесь же — превращение черновика в числа и проверка, всё ли заполнено.

import {
  calculateOffer,
  hasLetters,
  parseNumber,
  validateOffer,
  type OfferErrors,
  type OfferInput,
  type OfferMode,
  type OfferResult,
} from "./calc";

export type OfferDraft = {
  id: number;
  name: string;
  price: string;
  downPayment: string;
  months: string;
  mode: OfferMode;
  monthlyPayment: string;
  annualRate: string;
  oneOffFee: string;
  monthlyFee: string;
};

export function emptyDraft(id: number, name: string): OfferDraft {
  return {
    id,
    name,
    price: "",
    downPayment: "",
    months: "",
    mode: "payment",
    monthlyPayment: "",
    annualRate: "",
    oneOffFee: "",
    monthlyFee: "",
  };
}

/** Состояние расчёта для карточки предложения. */
export type DraftState =
  | { status: "incomplete"; errors: OfferErrors; missing: string[] } // не заполнены обязательные поля (missing — их названия)
  | { status: "invalid"; errors: OfferErrors } // есть ошибки в данных
  | { status: "ok"; input: OfferInput; result: OfferResult };

export function evaluateDraft(d: OfferDraft): DraftState {
  const input: OfferInput = {
    price: parseNumber(d.price),
    downPayment: parseNumber(d.downPayment, 0), // пустой взнос = 0
    months: parseNumber(d.months),
    mode: d.mode,
    monthlyPayment: parseNumber(d.monthlyPayment),
    annualRate: parseNumber(d.annualRate),
    oneOffFee: parseNumber(d.oneOffFee, 0), // пустая комиссия = 0
    monthlyFee: parseNumber(d.monthlyFee, 0),
  };

  // Ошибки показываем только для полей, в которых уже что-то написано
  const allErrors = validateOffer(input);
  const filled: Record<keyof OfferErrors, boolean> = {
    price: d.price.trim() !== "",
    downPayment: d.downPayment.trim() !== "",
    months: d.months.trim() !== "",
    monthlyPayment: d.monthlyPayment.trim() !== "",
    annualRate: d.annualRate.trim() !== "",
    oneOffFee: d.oneOffFee.trim() !== "",
    monthlyFee: d.monthlyFee.trim() !== "",
  };
  const visibleErrors: OfferErrors = {};
  for (const key of Object.keys(allErrors) as (keyof OfferErrors)[]) {
    if (!filled[key]) continue;
    // Буквы вместо цифр — говорим об этом прямо
    visibleErrors[key] = hasLetters(d[key]) ? "Только цифры, без букв" : allErrors[key];
  }

  if (Object.keys(visibleErrors).length > 0) return { status: "invalid", errors: visibleErrors };
  if (Object.keys(allErrors).length > 0) {
    // Называем, каких именно полей не хватает, — чтобы было понятно, что заполнить
    const missing: string[] = [];
    if (!filled.price) missing.push("цену");
    if (!filled.months) missing.push("срок");
    if (d.mode === "payment" && !filled.monthlyPayment) missing.push("платёж в месяц");
    if (d.mode === "rate" && !filled.annualRate) missing.push("ставку банка");
    return { status: "incomplete", errors: {}, missing };
  }
  return { status: "ok", input, result: calculateOffer(input) };
}

/** Пример: 3 реальных предложения из исследования (без названий магазинов и банков). */
export function exampleDrafts(): OfferDraft[] {
  return [
    { ...emptyDraft(1, "Рассрочка 12 мес."), price: "770 700", months: "12", monthlyPayment: "64 225" },
    { ...emptyDraft(2, "Рассрочка 24 мес."), price: "849 990", months: "24", monthlyPayment: "35 417" },
    { ...emptyDraft(3, "Кредит на 6 мес."), price: "770 700", months: "6", monthlyPayment: "143 017" },
  ];
}
