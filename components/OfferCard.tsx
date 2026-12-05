// Карточка с результатом расчёта одного предложения.

import { formatPercent, formatTenge, type OfferField } from "@/lib/calc";
import type { DraftState } from "@/lib/offerDraft";

// Названия полей — для списка ошибок
const FIELD_LABEL: Record<OfferField, string> = {
  price: "Цена",
  downPayment: "Первый взнос",
  months: "Срок",
  monthlyPayment: "Платёж в месяц",
  annualRate: "Ставка",
  oneOffFee: "Разовая комиссия",
  monthlyFee: "Комиссия в месяц",
};

// Слово, по которому видно, о каком поле сообщение. У комиссий его нет: их две, и сообщение общее.
const FIELD_WORD: Partial<Record<OfferField, string>> = {
  price: "цен",
  downPayment: "взнос",
  months: "срок",
  monthlyPayment: "платёж",
  annualRate: "ставк",
};

/** «Только цифры, без букв» → «Срок: только цифры, без букв»; «Цена должна быть больше 0» — без изменений. */
function withFieldName(field: OfferField, message: string) {
  const word = FIELD_WORD[field];
  if (word && message.toLowerCase().includes(word)) return message;
  return (
    <>
      <span className="text-label">{FIELD_LABEL[field]}:</span> {message.charAt(0).toLowerCase() + message.slice(1)}
    </>
  );
}

export default function OfferCard({ state }: { state: DraftState }) {
  if (state.status !== "ok") {
    return (
      <div className="rounded-card border border-dashed border-line px-5 py-4 text-sm leading-relaxed text-label">
        {state.status === "invalid" ? (
          // Перечисляем сами ошибки: на телефоне поле с ошибкой может быть за краем экрана
          <>
            <p>Проверьте данные:</p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {Object.entries(state.errors).map(([key, message]) => (
                <li key={key} className="flex gap-2 text-head">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-danger" aria-hidden />
                  <span>{withFieldName(key as OfferField, message)}</span>
                </li>
              ))}
            </ul>
          </>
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
