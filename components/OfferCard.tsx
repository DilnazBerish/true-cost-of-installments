// Карточка с результатом расчёта одного предложения.

import { formatPercent, formatTenge } from "@/lib/calc";
import type { DraftState } from "@/lib/offerDraft";

export default function OfferCard({ state }: { state: DraftState }) {
  if (state.status !== "ok") {
    return (
      <div className="rounded-card border border-dashed border-line px-5 py-4 text-sm leading-relaxed text-label">
        {state.status === "invalid" ? (
          "Исправьте поля, отмеченные красным."
        ) : (
          <>
            Чтобы увидеть расчёт, заполните: <span className="font-bold text-head">{state.missing.join(", ")}</span>.
          </>
        )}
      </div>
    );
  }

  const { input, result } = state;
  const hasOverpayment = result.overpayment > 0;
  const overpaymentShare = (result.overpayment / input.price) * 100; // переплата в % от цены

  return (
    <div className="rounded-card border border-accent/35 bg-card p-5">
      {/* Главное: итого и переплата */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-bold text-label">Итого заплатите</div>
          <div className="mt-1 font-display text-[26px] leading-none font-medium text-head tabular-nums">
            {formatTenge(result.totalCost)}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs font-bold text-label">Переплата</div>
          <div className="mt-1 font-display text-[22px] leading-none font-medium text-accent tabular-nums">
            {hasOverpayment ? "+" : ""}
            {formatTenge(result.overpayment)}
          </div>
        </div>
      </div>

      {/* Подробности */}
      <dl className="mt-5 grid gap-2.5 border-t border-line pt-4 text-sm">
        <Row
          label="Платёж в месяц"
          note={
            input.mode === "rate"
              ? "посчитан по ставке" + (input.monthlyFee > 0 ? ", с комиссией" : "")
              : input.monthlyFee > 0
                ? "с учётом комиссии"
                : undefined
          }
          value={formatTenge(result.monthlyTotal)}
        />
        {hasOverpayment && <Row label="Переплата от цены" value={formatPercent(overpaymentShare)} />}
        <Row
          label="Реальная годовая ставка"
          note="с учётом всех комиссий"
          value={result.effectiveRate === null ? "—" : formatPercent(result.effectiveRate)}
          accent
        />
      </dl>

      {result.overpayment < 0 && (
        <p className="mt-3 text-xs text-danger">Платежи в сумме меньше цены — проверьте, правильно ли введены данные.</p>
      )}
    </div>
  );
}

function Row({ label, value, note, accent }: { label: string; value: string; note?: string; accent?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-label">
        {label}
        {note && <span className="block text-xs text-hint">{note}</span>}
      </dt>
      <dd className={`font-display text-base font-medium tabular-nums ${accent ? "text-accent" : "text-head"}`}>
        {value}
      </dd>
    </div>
  );
}
