"use client";
// "use client" — этот компонент работает в браузере: он реагирует на ввод пользователя.
// Данные живут только в памяти страницы и пропадают, когда её закрывают.

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import OfferForm from "./OfferForm";
import Results from "./Results";
import { emptyDraft, evaluateDraft, exampleDrafts, type OfferDraft } from "@/lib/offerDraft";
import type { CalculatedOffer } from "@/lib/compare";
import { FEEDBACK_URL } from "@/lib/feedback";

const MAX_OFFERS = 3;
const LETTERS = ["A", "B", "C"];

export default function Calculator() {
  const [offers, setOffers] = useState<OfferDraft[]>([emptyDraft(1, "Предложение A"), emptyDraft(2, "Предложение B")]);
  // Какое предложение сейчас открыто (null — первое по списку)
  const [activeId, setActiveId] = useState<number | null>(null);
  const [view, setView] = useState<"form" | "results">("form"); // какой экран показываем
  const [budget, setBudget] = useState(""); // месячный бюджет для «Могу ли я себе это позволить?»
  const nextId = useRef(3); // счётчик для уникальных номеров предложений

  const active = offers.find((o) => o.id === activeId) ?? offers[0];

  // Next.js не закрывает страницу, когда вы уходите на главную, а прячет её — и при возвращении
  // показывает в том же виде. Поэтому в момент ухода возвращаемся к первому предложению:
  // в следующий раз калькулятор откроется на нём (введённые цифры остаются на месте).
  useEffect(() => {
    return () => setActiveId(null);
  }, []);

  // Какие предложения заполнены правильно и могут участвовать в сравнении
  const calculated: CalculatedOffer[] = [];
  const notReady: string[] = [];
  offers.forEach((o, i) => {
    const state = evaluateDraft(o);
    const name = o.name.trim() || `Предложение ${LETTERS[i]}`;
    if (state.status === "ok") calculated.push({ id: o.id, name, input: state.input, result: state.result });
    else notReady.push(name);
  });
  const canCompare = calculated.length >= 2;

  const updateOffer = (id: number, changes: Partial<OfferDraft>) =>
    setOffers((list) => list.map((o) => (o.id === id ? { ...o, ...changes } : o)));

  const addOffer = () => {
    if (offers.length >= MAX_OFFERS) return;
    const id = nextId.current++;
    setOffers((list) => [...list, emptyDraft(id, `Предложение ${LETTERS[list.length]}`)]);
    setActiveId(id);
  };

  const removeOffer = (id: number) => {
    const index = offers.findIndex((o) => o.id === id);
    const rest = offers.filter((o) => o.id !== id);
    setOffers(rest);
    setActiveId(rest[Math.max(0, index - 1)].id); // открываем соседнее предложение
  };

  const fillExample = () => {
    setOffers(exampleDrafts());
    setActiveId(null);
    nextId.current = 4;
  };

  const goTo = (next: "form" | "results") => {
    setView(next);
    window.scrollTo({ top: 0 }); // новый экран — с самого верха
  };

  // ---------- Экран 3: результат ----------
  if (view === "results" && canCompare) {
    return (
      <>
        <StepHeader
          label="РЕЗУЛЬТАТ"
          filled={3}
          back={<BackButton onClick={() => goTo("form")} />}
        />
        <h1 className="mt-6 font-display text-[28px] leading-tight font-medium text-head">Сравнение</h1>
        {notReady.length > 0 && (
          <p className="mt-1 text-sm text-label">Не заполнено и не попало в сравнение: {notReady.join(", ")}.</p>
        )}
        <div className="mt-5">
          <Results offers={calculated} budget={budget} onBudgetChange={setBudget} />
        </div>
        {/* Отзыв — в Google Форме, в новой вкладке (результат на этой вкладке не пропадёт) */}
        <a
          href={FEEDBACK_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 flex h-14 w-full items-center justify-center rounded-button border border-accent font-display text-lg font-semibold text-accent transition hover:bg-accent/10"
        >
          Оставить отзыв
        </a>
        <button
          type="button"
          onClick={() => goTo("form")}
          className="mt-3 h-14 w-full rounded-button border border-accent font-display text-lg font-semibold text-accent transition hover:bg-accent/10"
        >
          Изменить предложения
        </button>
      </>
    );
  }

  // ---------- Экран 2: ввод предложений ----------
  return (
    <>
      <StepHeader
        label="ШАГ 2 ИЗ 3"
        filled={2}
        back={
          <Link href="/" aria-label="Назад" className={backButtonClass}>
            <ArrowLeft />
          </Link>
        }
      />
      <h1 className="mt-6 font-display text-[28px] leading-tight font-medium text-head">Ваши предложения</h1>
      <p className="mt-1 text-sm text-label">До 3 предложений рассрочки или кредита.</p>

      <section className="mt-5">
        {/* Вкладки предложений: открытое — жёлтое и с полным названием, остальные — буквой */}
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Предложения">
          {offers.map((offer, i) => {
            const isActive = offer.id === active.id;
            return (
              <button
                key={offer.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={offer.name}
                onClick={() => setActiveId(offer.id)}
                className={`h-11 rounded-button px-5 text-sm font-bold transition ${
                  isActive
                    ? "max-w-[60%] truncate bg-accent text-on-accent"
                    : "min-w-11 border border-edge bg-card text-head hover:border-accent/40"
                }`}
              >
                {isActive ? offer.name || `Предложение ${LETTERS[i]}` : LETTERS[i]}
              </button>
            );
          })}
          {offers.length < MAX_OFFERS && (
            <button
              type="button"
              onClick={addOffer}
              aria-label="Добавить предложение"
              className="h-11 min-w-11 rounded-button border border-dashed border-accent/30 px-4 text-sm font-bold text-label transition hover:border-accent/60 hover:text-head"
            >
              + {LETTERS[offers.length]}
            </button>
          )}
          <button
            type="button"
            onClick={fillExample}
            className="ml-auto text-xs text-hint underline decoration-hint/40 underline-offset-4 hover:text-label"
          >
            Пример
          </button>
        </div>

        <div className="mt-4">
          <OfferForm
            key={active.id}
            offer={active}
            onChange={(changes) => updateOffer(active.id, changes)}
            onRemove={offers.length > 1 ? () => removeOffer(active.id) : undefined}
          />
        </div>

        <p className="mt-4 px-1 text-xs leading-relaxed text-hint">
          Мы не сохраняем ваши данные. Не вводите имена, телефоны или номера карт.
        </p>

        {/* Кнопка «Сравнить» — прилипает к низу экрана */}
        <div className="sticky bottom-0 -mx-5 mt-4 bg-gradient-to-t from-page via-page/95 to-transparent px-5 pt-6 pb-4">
          <button
            type="button"
            onClick={() => goTo("results")}
            disabled={!canCompare}
            className="h-14 w-full rounded-button bg-accent font-display text-lg font-semibold text-on-accent transition hover:brightness-105 disabled:cursor-not-allowed disabled:bg-line disabled:text-hint disabled:hover:brightness-100"
          >
            Сравнить →
          </button>
          {!canCompare && (
            <p className="mt-2 text-center text-xs text-hint">
              Заполните хотя бы 2 предложения — {calculated.length} из 2 готово
            </p>
          )}
        </div>
      </section>
    </>
  );
}

// ---------- Мелкие общие части ----------

const backButtonClass =
  "flex h-11 w-11 items-center justify-center rounded-2xl border border-edge bg-card text-head transition hover:border-accent/40";

function ArrowLeft() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="M10 3 5 8l5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="Назад к предложениям" className={backButtonClass}>
      <ArrowLeft />
    </button>
  );
}

// Верхняя строка: «назад», подпись шага и полоски прогресса
function StepHeader({ label, filled, back }: { label: string; filled: number; back: ReactNode }) {
  return (
    <>
      <div className="flex items-center justify-between">
        {back}
        <span className="font-display text-xs font-medium tracking-[0.2em] text-label">{label}</span>
      </div>
      <div className="mt-5 flex gap-1.5" aria-hidden>
        {[1, 2, 3].map((n) => (
          <span key={n} className={`h-1 flex-1 rounded-full ${n <= filled ? "bg-accent" : "bg-line"}`} />
        ))}
      </div>
    </>
  );
}
