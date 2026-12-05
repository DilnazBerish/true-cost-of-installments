// Все расчёты приложения. Здесь только математика — без интерфейса и без ИИ.
// Gemini никогда не считает сам: он получает уже готовые цифры отсюда.

/** Что пользователь знает о предложении: платёж или ставку. */
export type OfferMode = "payment" | "rate";

/** Данные одного предложения (уже в виде чисел). */
export type OfferInput = {
  price: number; // цена при оплате сразу, ₸
  downPayment: number; // первый взнос, ₸
  months: number; // срок, месяцев
  mode: OfferMode;
  monthlyPayment: number; // платёж в месяц, ₸ (если mode = "payment")
  annualRate: number; // ставка банка, % годовых (если mode = "rate")
  oneOffFee: number; // разовая комиссия, ₸
  monthlyFee: number; // ежемесячная комиссия, ₸
};

/** Результат расчёта одного предложения. */
export type OfferResult = {
  monthlyPayment: number; // платёж без комиссии, ₸
  monthlyTotal: number; // платёж + ежемесячная комиссия, ₸
  totalCost: number; // всё, что человек заплатит в итоге, ₸
  overpayment: number; // итоговая стоимость − цена, ₸
  effectiveRate: number | null; // эффективная годовая ставка, % (null — если в долг ничего не берётся)
};

/**
 * Платёж по аннуитету — равные платежи каждый месяц.
 * principal — сколько берём в долг, annualRate — % годовых, months — срок.
 * Округляем до целого тенге, как в реальных графиках платежей.
 */
export function annuityPayment(principal: number, annualRate: number, months: number): number {
  const r = annualRate / 100 / 12; // ставка за один месяц
  if (r === 0) return Math.round(principal / months);
  const payment = (principal * r) / (1 - Math.pow(1 + r, -months));
  return Math.round(payment);
}

/**
 * Эффективная годовая ставка (как ГЭСВ), с учётом комиссий.
 *
 * Идея простыми словами: банк или магазин фактически «даёт» вам
 * net = цена − взнос − разовая комиссия, а вы отдаёте payment каждый месяц.
 * Ищем такую месячную ставку r, при которой эти суммы равны:
 *   net = payment / (1+r) + payment / (1+r)² + … + payment / (1+r)^months
 * Затем переводим в годовую: (1 + r)^12 − 1.
 * r ищем «делением пополам» — пробуем середину и сужаем промежуток.
 */
export function effectiveAnnualRate(net: number, payment: number, months: number): number | null {
  if (net <= 0 || months <= 0) return null; // в долг ничего не берётся — ставки нет

  // Сколько «стоят сегодня» все будущие платежи при месячной ставке r
  const presentValue = (r: number) => {
    if (r === 0) return payment * months;
    return (payment * (1 - Math.pow(1 + r, -months))) / r;
  };

  if (presentValue(0) === net) return 0; // отдаём ровно столько, сколько взяли

  let low = -0.99; // −99% в месяц (если платежи меньше долга, ставка отрицательная)
  let high = 10; // +1000% в месяц — больше в реальности не бывает
  for (let i = 0; i < 200; i++) {
    const mid = (low + high) / 2;
    if (presentValue(mid) > net) low = mid;
    else high = mid;
  }
  const monthly = (low + high) / 2;
  return (Math.pow(1 + monthly, 12) - 1) * 100;
}

/** Главная функция: считает всё по одному предложению. */
export function calculateOffer(input: OfferInput): OfferResult {
  const principal = input.price - input.downPayment; // сколько берём в долг

  const monthlyPayment =
    input.mode === "rate"
      ? annuityPayment(principal, input.annualRate, input.months)
      : input.monthlyPayment;

  const monthlyTotal = monthlyPayment + input.monthlyFee;
  const totalCost = input.downPayment + monthlyTotal * input.months + input.oneOffFee;
  const overpayment = totalCost - input.price;

  const net = principal - input.oneOffFee; // сколько на самом деле получаем в долг
  const effectiveRate = effectiveAnnualRate(net, monthlyTotal, input.months);

  return { monthlyPayment, monthlyTotal, totalCost, overpayment, effectiveRate };
}

// ---------- Проверка введённых данных ----------

export type OfferField = keyof Omit<OfferInput, "mode">;
export type OfferErrors = Partial<Record<OfferField, string>>;

/** Проверяет данные и возвращает понятные ошибки на русском. Пустой объект — ошибок нет. */
export function validateOffer(input: OfferInput): OfferErrors {
  const errors: OfferErrors = {};
  const bad = (n: number) => !Number.isFinite(n);

  if (bad(input.price) || input.price <= 0) errors.price = "Укажите цену больше 0";

  if (bad(input.downPayment) || input.downPayment < 0) {
    errors.downPayment = "Взнос не может быть отрицательным";
  } else if (!errors.price && input.downPayment >= input.price) {
    errors.downPayment = "Взнос должен быть меньше цены";
  }

  if (bad(input.months) || !Number.isInteger(input.months) || input.months < 1 || input.months > 120) {
    errors.months = "Срок — целое число от 1 до 120 месяцев";
  }

  if (input.mode === "payment") {
    if (bad(input.monthlyPayment) || input.monthlyPayment <= 0) {
      errors.monthlyPayment = "Укажите платёж больше 0";
    }
  } else if (bad(input.annualRate) || input.annualRate < 0 || input.annualRate > 200) {
    errors.annualRate = "Ставка — от 0 до 200% годовых";
  }

  if (bad(input.oneOffFee) || input.oneOffFee < 0) errors.oneOffFee = "Комиссия не может быть отрицательной";
  if (bad(input.monthlyFee) || input.monthlyFee < 0) errors.monthlyFee = "Комиссия не может быть отрицательной";

  return errors;
}

// ---------- Форматирование для показа ----------

/** «770 700 ₸» */
export function formatTenge(n: number): string {
  return `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(Math.round(n))} ₸`;
}

/** «45,2%» */
export function formatPercent(n: number): string {
  return `${new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n)}%`;
}

/**
 * Превращает текст из поля в число: «770 700» → 770700, «18,5» → 18.5.
 * Пустое поле → NaN (а для необязательных полей — значение по умолчанию).
 */
export function parseNumber(text: string, emptyValue = NaN): number {
  const cleaned = text.replace(/[\s ₸%]/g, "").replace(",", ".");
  if (cleaned === "") return emptyValue;
  return Number(cleaned);
}
