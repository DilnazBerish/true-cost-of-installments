// «Могу ли я себе это позволить?» — человек вводит бюджет и видит, какую часть займёт платёж.

import { formatPercent, formatTenge, parseNumber } from "@/lib/calc";
import { affordSignal, budgetShare, SIGNAL_HINT, SIGNAL_LABEL, type AffordSignal } from "@/lib/afford";
import type { CalculatedOffer } from "@/lib/compare";

// Цвет сигнала: текст + цвет вместе (не только цвет — так понятнее всем)
const SIGNAL_TEXT: Record<AffordSignal, string> = {
  comfortable: "text-accent",
  careful: "text-careful",
  risky: "text-danger",
};
const SIGNAL_STROKE: Record<AffordSignal, string> = {
  comfortable: "stroke-accent",
  careful: "stroke-careful",
  risky: "stroke-danger",
};

type Props = {
  offers: CalculatedOffer[];
  bestId: number; // самое дешёвое предложение — для него рисуем большое кольцо
  budget: string; // текст из поля (хранится в калькуляторе, чтобы не пропадал при переходах)
  onBudgetChange: (value: string) => void;
};

export default function AffordCard({ offers, bestId, budget, onBudgetChange }: Props) {
  const value = parseNumber(budget);
  const hasValue = budget.trim() !== "";
  const isValid = Number.isFinite(value) && value > 0;
  const best = offers.find((o) => o.id === bestId) ?? offers[0];

  const rows = isValid
    ? offers.map((o) => {
        const share = budgetShare(o.result.monthlyTotal, value);
        return { offer: o, share, signal: affordSignal(share) };
      })
    : [];
  const bestRow = rows.find((r) => r.offer.id === best.id);

  return (
    <section className="rounded-card border border-edge bg-card p-5">
      <h2 className="font-display text-xs font-medium tracking-[0.18em] text-label">МОГУ ЛИ Я СЕБЕ ЭТО ПОЗВОЛИТЬ?</h2>

      <label className="mt-4 block">
        <span className="block text-xs font-bold text-label">Ваш бюджет в месяц, ₸</span>
        <input
          type="text"
          inputMode="decimal"
          value={budget}
          onChange={(e) => onBudgetChange(e.target.value)}
          className={`mt-1.5 h-12 w-full rounded-field border bg-field px-3.5 text-base text-text tabular-nums outline-none ${
            hasValue && !isValid ? "border-danger/70 focus:border-danger" : "border-line focus:border-accent/60"
          }`}
        />
        <span className={`mt-1 block text-xs ${hasValue && !isValid ? "text-danger" : "text-hint"}`}>
          {hasValue && !isValid
            ? "Укажите сумму больше 0"
            : "Сколько денег у вас в месяц на все расходы. Мы его не сохраняем."}
        </span>
      </label>

      {bestRow && (
        <>
          {/* Большое кольцо — для самого дешёвого предложения */}
          <div className="mt-5 flex items-center gap-5">
            <Ring share={bestRow.share} signal={bestRow.signal} />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-head">{best.name}</div>
              <div className={`mt-0.5 font-display text-xl font-semibold ${SIGNAL_TEXT[bestRow.signal]}`}>
                {SIGNAL_LABEL[bestRow.signal]}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-label">
                {formatTenge(best.result.monthlyTotal)} в месяц из {formatTenge(value)}. {SIGNAL_HINT[bestRow.signal]}
              </p>
            </div>
          </div>

          {/* Остальные предложения — строками */}
          {rows.length > 1 && (
            <ul className="mt-5 flex flex-col gap-2.5 border-t border-line pt-4">
              {rows.map(({ offer, share, signal }) => (
                <li key={offer.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate text-text">{offer.name}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="font-display font-medium text-head tabular-nums">{formatPercent(share)}</span>
                    <span
                      className={`rounded-button border border-current/30 px-2.5 py-0.5 text-xs font-bold ${SIGNAL_TEXT[signal]}`}
                    >
                      {SIGNAL_LABEL[signal]}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-4 text-xs leading-relaxed text-hint">
            До 20% бюджета — комфортно, 20–35% — осторожно, больше 35% — рискованно.
          </p>
        </>
      )}
    </section>
  );
}

// Кольцо с процентом в центре (как на макете)
function Ring({ share, signal }: { share: number; signal: AffordSignal }) {
  const r = 34;
  const circumference = 2 * Math.PI * r;
  const filled = Math.min(share, 100) / 100; // больше 100% — кольцо просто полное
  return (
    <div className="relative h-[92px] w-[92px] shrink-0">
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="40" cy="40" r={r} fill="none" strokeWidth="7" className="stroke-field" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${filled * circumference} ${circumference}`}
          className={`${SIGNAL_STROKE[signal]} transition-[stroke-dasharray] duration-500`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-lg leading-none font-semibold text-head tabular-nums">
          {formatPercent(share)}
        </span>
        <span className="mt-1 text-[10px] text-label">бюджета</span>
      </div>
    </div>
  );
}
