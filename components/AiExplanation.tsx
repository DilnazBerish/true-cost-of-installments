"use client";
// Объяснение от ИИ на экране результата.
// Браузер отправляет на наш сервер (/api/explain) только введённые данные — не напрямую в Gemini.
// Если ИИ недоступен, цифры выше всё равно показаны: их посчитал код, а не ИИ.

import { useCallback, useEffect, useState } from "react";
import type { CalculatedOffer } from "@/lib/compare";
import type { Explanation } from "@/lib/explain";

type State =
  | { status: "loading" }
  | { status: "ok"; explanation: Explanation }
  | { status: "error"; reason: Reason };

// Почему объяснения нет: ИИ не подключён / слишком много запросов / другая ошибка
type Reason = "not_configured" | "rate_limited" | "failed";

// Уже полученные объяснения — пока страница открыта, чтобы не спрашивать ИИ повторно
// при переходе «назад → сравнить» с теми же данными. Закрыли страницу — всё пропало.
const cache = new Map<string, Explanation>();

// Запросы, которые уже в пути. Если такой же запрос уже отправлен — ждём его ответа,
// а не отправляем второй (иначе Gemini вызывается дважды и тратится квота ключа).
type Result = { ok: true; explanation: Explanation } | { ok: false; reason: Reason };
const inflight = new Map<string, Promise<Result>>();

function requestExplanation(body: string): Promise<Result> {
  let request = inflight.get(body);
  if (!request) {
    request = fetch("/api/explain", { method: "POST", headers: { "Content-Type": "application/json" }, body })
      .then(async (res): Promise<Result> => {
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.explanation) {
          cache.set(body, data.explanation);
          return { ok: true, explanation: data.explanation };
        }
        if (data.error === "not_configured") return { ok: false, reason: "not_configured" };
        if (res.status === 429) return { ok: false, reason: "rate_limited" };
        return { ok: false, reason: "failed" };
      })
      .catch((): Result => ({ ok: false, reason: "failed" }))
      .finally(() => inflight.delete(body));
    inflight.set(body, request);
  }
  return request;
}

export default function AiExplanation({ offers }: { offers: CalculatedOffer[] }) {
  // Отправляем только введённые данные; итоги сервер посчитает сам
  const body = JSON.stringify({ offers: offers.map((o) => ({ name: o.name, input: o.input })) });
  const cached = cache.get(body);
  const [state, setState] = useState<State>(cached ? { status: "ok", explanation: cached } : { status: "loading" });
  const [attempt, setAttempt] = useState(0); // для кнопки «Попробовать ещё раз»

  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    if (cache.has(body)) return;
    let active = true; // ушли с экрана — ответ уже не показываем (но он сохранится в кэше)
    requestExplanation(body).then((result) => {
      if (!active) return;
      setState(result.ok ? { status: "ok", explanation: result.explanation } : { status: "error", reason: result.reason });
    });
    return () => {
      active = false;
    };
  }, [body, attempt]);

  return (
    <section aria-live="polite" className="flex flex-col gap-4">
      <div className="rounded-card border border-edge bg-card p-5">
        <h2 className="flex items-center gap-2 font-display text-xs font-medium tracking-[0.18em] text-label">
          <Sparkle /> ИИ ОБЪЯСНЯЕТ
        </h2>

        {state.status === "loading" && <Skeleton />}

        {state.status === "error" && (
          <div className="mt-3 text-sm leading-relaxed text-label">
            <p>
              {ERROR_TEXT[state.reason]}{" "}
              Цифры выше посчитаны без ИИ и верны.
            </p>
            {state.reason !== "not_configured" && (
              <button
                type="button"
                onClick={retry}
                className="mt-3 rounded-button border border-accent/50 px-4 py-2 text-sm font-bold text-accent hover:bg-accent/10"
              >
                Попробовать ещё раз
              </button>
            )}
          </div>
        )}

        {state.status === "ok" && (
          <div className="mt-3">
            <p className="font-display text-lg leading-snug font-medium text-head">{state.explanation.verdict}</p>
            <ul className="mt-4 flex flex-col gap-3">
              {state.explanation.cards.map((card, i) => (
                <li key={i} className="rounded-2xl bg-field px-4 py-3">
                  <div className="text-sm font-bold text-accent">{card.title}</div>
                  <p className="mt-1 text-sm leading-relaxed text-text">{card.text}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {state.status === "ok" && (
        <div className="rounded-card border border-edge bg-card p-5">
          <h2 className="font-display text-xs font-medium tracking-[0.18em] text-label">СПРОСИТЕ ПРОДАВЦА ИЛИ БАНК</h2>
          <ul className="mt-3 flex flex-col gap-2.5">
            {state.explanation.questions.map((q, i) => (
              <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-text">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                {q}
              </li>
            ))}
          </ul>
        </div>
      )}

      {state.status === "ok" && (
        <p className="px-1 text-xs leading-relaxed text-hint">
          Текст написал ИИ по цифрам выше и может ошибаться в формулировках. Сами цифры посчитаны программой.
        </p>
      )}
    </section>
  );
}

const ERROR_TEXT: Record<Reason, string> = {
  not_configured: "Объяснение от ИИ пока не подключено.",
  rate_limited: "Слишком много запросов к ИИ — попробуйте через минуту.",
  failed: "Объяснение от ИИ сейчас недоступно.",
};

function Skeleton() {
  return (
    <div className="mt-3 animate-pulse" aria-label="ИИ разбирает цифры">
      <p className="text-sm text-label">ИИ разбирает цифры…</p>
      <div className="mt-3 h-4 w-11/12 rounded-full bg-field" />
      <div className="mt-2 h-4 w-8/12 rounded-full bg-field" />
      <div className="mt-4 h-16 rounded-2xl bg-field" />
      <div className="mt-3 h-16 rounded-2xl bg-field" />
    </div>
  );
}

function Sparkle() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden className="text-accent">
      <path d="M6 0c.4 3.2 2.8 5.6 6 6-3.2.4-5.6 2.8-6 6-.4-3.2-2.8-5.6-6-6 3.2-.4 5.6-2.8 6-6Z" fill="currentColor" />
    </svg>
  );
}
