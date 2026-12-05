// Экран результата: лучшее предложение, таблица сравнения, полоски ставок, «могу ли я себе это позволить» и объяснение от ИИ.

import AffordCard from "./AffordCard";
import AiExplanation from "./AiExplanation";
import { formatPercent, formatTenge } from "@/lib/calc";
import { compareOffers, type CalculatedOffer } from "@/lib/compare";

type Props = {
  offers: CalculatedOffer[];
  budget: string;
  onBudgetChange: (value: string) => void;
};

export default function Results({ offers, budget, onBudgetChange }: Props) {
  const cmp = compareOffers(offers);
  const cheapest = offers.filter((o) => cmp.cheapestIds.includes(o.id));
  const isTie = cheapest.length > 1;
  const best = cheapest[0];

  return (
    <div className="flex flex-col gap-4">
      {/* Лучшее предложение — жёлтая карточка */}
      <section className="rounded-card bg-accent p-5 text-on-accent">
        <div className="font-display text-xs font-semibold tracking-[0.18em]">
          {isTie ? "ОДИНАКОВО ВЫГОДНО" : "ДЕШЕВЛЕ ВСЕГО В ИТОГЕ"}
        </div>
        <div className="mt-1.5 font-display text-[26px] leading-tight font-semibold">
          {cheapest.map((o) => o.name).join(" и ")}
        </div>
        <div className="mt-1.5 text-sm font-semibold">
          {formatTenge(best.result.totalCost)} всего · {formatTenge(best.result.monthlyTotal)} в месяц
        </div>
        {cmp.savings !== null && (
          <div className="mt-3 inline-block rounded-button bg-on-accent/10 px-3 py-1 text-xs font-bold">
            на {formatTenge(cmp.savings)} дешевле следующего варианта
          </div>
        )}
      </section>

      {/* Таблица сравнения */}
      <section className="rounded-card border border-edge bg-card p-5">
        <h2 className="font-display text-xs font-medium tracking-[0.18em] text-label">СРАВНЕНИЕ</h2>
        <div className="mt-3 -mx-1 overflow-x-auto">
          <table className="w-full border-separate border-spacing-x-0.5 text-sm">
            <thead>
              <tr>
                <th className="w-16" />
                {offers.map((o) => {
                  const isBest = cmp.cheapestIds.includes(o.id);
                  return (
                    <th
                      key={o.id}
                      scope="col"
                      className={`rounded-t-2xl px-1.5 pt-2.5 pb-1 text-left align-bottom text-xs leading-snug font-bold ${
                        isBest ? "bg-accent/10 text-accent" : "text-head"
                      }`}
                    >
                      {o.name}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              <Row label="Итого" offers={offers} bestIds={cmp.cheapestIds} cheapestIds={cmp.cheapestIds} value={(o) => formatTenge(o.result.totalCost)} strong />
              <Row
                label="Переплата"
                offers={offers}
                bestIds={cmp.lowestOverpaymentIds}
                cheapestIds={cmp.cheapestIds}
                value={(o) => (o.result.overpayment > 0 ? "+" : "") + formatTenge(o.result.overpayment)}
              />
              <Row
                label="Ставка"
                offers={offers}
                bestIds={cmp.lowestRateIds}
                cheapestIds={cmp.cheapestIds}
                value={(o) => (o.result.effectiveRate === null ? "—" : formatPercent(o.result.effectiveRate))}
              />
              <Row label="В месяц" offers={offers} cheapestIds={cmp.cheapestIds} value={(o) => formatTenge(o.result.monthlyTotal)} />
              <Row label="Срок" offers={offers} cheapestIds={cmp.cheapestIds} value={(o) => `${o.input.months} мес.`} last />
            </tbody>
          </table>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-hint">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden /> — лучшее значение в строке
        </p>
      </section>

      {/* Полоски годовой ставки — как на макете */}
      <section className="rounded-card border border-edge bg-card p-5">
        <h2 className="font-display text-xs font-medium tracking-[0.18em] text-label">ГОДОВАЯ СТАВКА</h2>
        <ul className="mt-4 flex flex-col gap-4">
          {offers.map((o) => {
            const rate = o.result.effectiveRate;
            const isLowest = cmp.lowestRateIds.includes(o.id);
            // Ширина полоски — доля от самой высокой ставки (минимум 3%, чтобы полоска была видна)
            const width = rate === null || cmp.maxRate === 0 ? 3 : Math.max(3, (rate / cmp.maxRate) * 100);
            return (
              <li key={o.id}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 text-text">
                    <span className="font-bold">{o.name}</span>
                    <span className="text-label"> · переплата {formatTenge(o.result.overpayment)}</span>
                  </span>
                  <span className={`font-display font-semibold tabular-nums ${isLowest ? "text-accent" : "text-head"}`}>
                    {rate === null ? "—" : formatPercent(rate)}
                  </span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-field">
                  <div
                    className={`h-2 rounded-full ${isLowest ? "bg-accent" : "bg-hint"}`}
                    style={{ width: `${width}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-xs leading-relaxed text-hint">
          Ставка показывает, сколько стоит долг за год, — по ней честно сравнивать предложения с разным сроком.
        </p>
      </section>

      {/* «Могу ли я себе это позволить?» (шаг 6) */}
      <AffordCard offers={offers} bestId={best.id} budget={budget} onBudgetChange={onBudgetChange} />

      {/* Объяснение от ИИ (шаг 4). Цифры выше от него не зависят */}
      <AiExplanation offers={offers} />
    </div>
  );
}

// Одна строка таблицы: подпись и значения по каждому предложению
function Row({
  label,
  offers,
  value,
  bestIds = [],
  cheapestIds,
  strong,
  last,
}: {
  label: string;
  offers: CalculatedOffer[];
  value: (o: CalculatedOffer) => string;
  bestIds?: number[];
  cheapestIds: number[];
  strong?: boolean;
  last?: boolean;
}) {
  // Отмечаем лучшее значение, только если оно не у всех одинаковое
  const markBest = bestIds.length > 0 && bestIds.length < offers.length;
  return (
    <tr>
      <th scope="row" className="py-2 pr-1 text-left align-top text-[11px] leading-snug font-bold text-label">
        {label}
      </th>
      {offers.map((o) => {
        const isBest = markBest && bestIds.includes(o.id);
        const inBestColumn = cheapestIds.includes(o.id);
        return (
          <td
            key={o.id}
            className={`px-1.5 py-2 align-top font-display tabular-nums ${strong ? "text-[14px] font-semibold" : "text-[13px] font-medium"} ${
              inBestColumn ? "bg-accent/10" : ""
            } ${last && inBestColumn ? "rounded-b-2xl" : ""} ${isBest ? "text-accent" : "text-head"}`}
          >
            <span className="inline-flex items-center gap-0.5 whitespace-nowrap">
              {value(o)}
              {isBest && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-label="лучшее" />}
            </span>
          </td>
        );
      })}
    </tr>
  );
}
