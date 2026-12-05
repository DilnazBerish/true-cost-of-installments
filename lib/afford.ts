// «Могу ли я себе это позволить?» — какую часть месячного бюджета займёт платёж.
// Только логика, без интерфейса.

export type AffordSignal = "comfortable" | "careful" | "risky";

// Пороги из правил проекта (CLAUDE.md)
export const COMFORTABLE_BELOW = 20; // меньше 20% — комфортно
export const CAREFUL_UP_TO = 35; // от 20% до 35% включительно — осторожно; больше — рискованно

/**
 * Доля платежа в бюджете, %, округлённая до 0,1 —
 * ровно так, как её видит пользователь. Сигнал считаем по этому же числу,
 * чтобы на экране не было «20,0% — комфортно».
 */
export function budgetShare(monthlyPayment: number, monthlyBudget: number): number {
  return Math.round((monthlyPayment / monthlyBudget) * 1000) / 10;
}

export function affordSignal(sharePercent: number): AffordSignal {
  if (sharePercent < COMFORTABLE_BELOW) return "comfortable";
  if (sharePercent <= CAREFUL_UP_TO) return "careful";
  return "risky";
}

export const SIGNAL_LABEL: Record<AffordSignal, string> = {
  comfortable: "Комфортно",
  careful: "Осторожно",
  risky: "Рискованно",
};

export const SIGNAL_HINT: Record<AffordSignal, string> = {
  comfortable: "Платёж занимает небольшую часть бюджета.",
  careful: "Платёж заметный — останется меньше на другие расходы.",
  risky: "Платёж занимает большую часть бюджета — будет тяжело.",
};
