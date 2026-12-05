// Форма одного предложения + карточка с результатом под ней.

import OfferCard from "./OfferCard";
import { evaluateDraft, type OfferDraft } from "@/lib/offerDraft";
import type { OfferField } from "@/lib/calc";

type Props = {
  offer: OfferDraft;
  onChange: (changes: Partial<OfferDraft>) => void;
  onRemove?: () => void; // нет кнопки «Удалить», если предложение осталось одно
};

export default function OfferForm({ offer, onChange, onRemove }: Props) {
  const state = evaluateDraft(offer);
  const errors = state.status === "ok" ? {} : state.errors;

  // Одно числовое поле: подпись сверху, ошибка или подсказка снизу
  const field = (key: OfferField, label: string, placeholder: string, hint?: string) => (
    <label className="block min-w-0">
      <span className="block text-xs font-bold text-label">{label}</span>
      <input
        type="text"
        inputMode="decimal"
        value={offer[key]}
        placeholder={placeholder}
        onChange={(e) => onChange({ [key]: e.target.value })}
        className={`mt-1.5 h-12 w-full rounded-field border bg-field px-3.5 text-base text-text tabular-nums transition outline-none placeholder:text-hint/60 ${
          errors[key] ? "border-danger/70 focus:border-danger" : "border-line focus:border-accent/60"
        }`}
      />
      {errors[key] ? (
        <span className="mt-1 block text-xs leading-snug text-danger">{errors[key]}</span>
      ) : hint ? (
        <span className="mt-1 block text-xs leading-snug text-hint">{hint}</span>
      ) : null}
    </label>
  );

  const modeButton = (mode: OfferDraft["mode"], label: string) => (
    <button
      type="button"
      onClick={() => onChange({ mode })}
      aria-pressed={offer.mode === mode}
      className={`h-9 flex-1 rounded-button text-sm font-bold transition ${
        offer.mode === mode ? "bg-accent text-on-accent" : "text-label hover:text-head"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-card border border-edge bg-card p-5">
        <div className="mb-4 flex items-center gap-2">
          <input
            type="text"
            value={offer.name}
            onChange={(e) => onChange({ name: e.target.value })}
            aria-label="Название предложения"
            className="min-w-0 flex-1 rounded-field border border-transparent bg-transparent px-1 py-1 font-display text-lg font-medium text-head outline-none hover:border-line focus:border-line"
          />
          {onRemove && (
            <button type="button" onClick={onRemove} className="text-xs text-hint hover:text-danger">
              Удалить
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-4">
          {field("price", "Цена, ₸", "")}
          {field("downPayment", "Первый взнос, ₸", "0")}

          <div className="col-span-2 flex gap-1 rounded-button border border-line bg-field p-1">
            {modeButton("payment", "Знаю платёж")}
            {modeButton("rate", "Знаю ставку")}
          </div>

          {field("months", "Срок, мес.", "")}
          {offer.mode === "payment"
            ? field("monthlyPayment", "Платёж в месяц, ₸", "")
            : field("annualRate", "Ставка, % годовых", "", "Платёж посчитаем сами")}

          {field("oneOffFee", "Разовая комиссия, ₸", "0")}
          {field("monthlyFee", "Комиссия в месяц, ₸", "0")}
        </div>
      </div>

      <OfferCard state={state} />
    </div>
  );
}
