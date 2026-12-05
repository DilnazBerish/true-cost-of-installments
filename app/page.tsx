import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { calculateOffer, formatTenge } from "@/lib/calc";

export const metadata: Metadata = {
  title: "True Cost — настоящая цена рассрочки",
  description: "Рассрочка или кредит? Сравните до 3 предложений и увидьте реальную переплату. ИИ объяснит результат простыми словами.",
};

// Пример для карточки «Скрытая переплата»: ноутбук 300 000 ₸ на 24 месяца по 13 750 ₸.
// Переплату считает наша формула, а не вписана вручную.
const EXAMPLE = { price: 300000, months: 24, monthlyPayment: 13750 };
const exampleResult = calculateOffer({
  ...EXAMPLE,
  downPayment: 0,
  mode: "payment",
  annualRate: 0,
  oneOffFee: 0,
  monthlyFee: 0,
});

// Главная страница (лендинг): http://localhost:3000
export default function Home() {
  return (
    <main className="flex min-h-[calc(100dvh-4.5rem)] flex-col pt-6 pb-2">
      {/* Логотип */}
      <div className="flex items-center gap-2.5 font-display text-lg font-semibold text-head">
        <span className="h-3 w-3 rounded-full bg-accent shadow-[0_0_12px_rgb(247_227_150/0.6)]" aria-hidden />
        True Cost
      </div>

      {/* Заголовок */}
      <p className="mt-12 font-display text-xs font-semibold tracking-[0.2em] text-accent">РАССРОЧКА ИЛИ КРЕДИТ?</p>
      <h1 className="mt-3 font-display text-[38px] leading-[1.1] font-medium text-head">
        Узнайте настоящую цену покупки
      </h1>
      <p className="mt-4 text-base leading-relaxed text-label">
        Сравните до 3 предложений рассрочки или кредита. ИИ объяснит результат простыми словами.
      </p>

      {/* Пример скрытой переплаты */}
      <div className="relative mt-8 overflow-hidden rounded-card border border-edge bg-card p-5">
        <div aria-hidden className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-accent/10 blur-2xl" />
        <p className="font-display text-xs font-medium tracking-[0.18em] text-label">СКРЫТАЯ ПЕРЕПЛАТА</p>
        <p className="mt-2 font-display text-[44px] leading-none font-medium text-accent tabular-nums">
          +{formatTenge(exampleResult.overpayment)}
        </p>
        <p className="mt-3 text-sm text-hint">
          пример · ноутбук {formatTenge(EXAMPLE.price)} · {EXAMPLE.months} месяца по {formatTenge(EXAMPLE.monthlyPayment)}
        </p>
      </div>

      {/* 3 преимущества */}
      <ul className="mt-8 flex flex-col gap-4">
        <Benefit icon={<ChartIcon />}>Сравнение до 3 предложений</Benefit>
        <Benefit icon={<SparkleIcon />}>Объяснение от ИИ простыми словами</Benefit>
        <Benefit icon={<PieIcon />}>Проверка: могу ли я себе это позволить?</Benefit>
      </ul>

      {/* Главная кнопка — прижата к низу экрана на телефоне */}
      <div className="mt-auto pt-10">
        <Link
          href="/calculator"
          className="flex h-14 items-center justify-center rounded-button bg-accent font-display text-lg font-semibold text-on-accent shadow-[0_8px_30px_rgb(247_227_150/0.15)] transition hover:brightness-105"
        >
          Сравнить предложения →
        </Link>
      </div>
    </main>
  );
}

function Benefit({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-edge bg-card text-accent">
        {icon}
      </span>
      <span className="text-[15px] leading-snug font-bold text-text">{children}</span>
    </li>
  );
}

// ---------- Иконки (простые линии, как на макете) ----------

const iconProps = {
  width: 20,
  height: 20,
  viewBox: "0 0 20 20",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function ChartIcon() {
  return (
    <svg {...iconProps}>
      <path d="M3 16.5h14M5.5 13.5V9M10 13.5V5M14.5 13.5v-6" />
    </svg>
  );
}

function SparkleIcon() {
  return (
    <svg {...iconProps}>
      <path d="M10 2.5c.6 4 3.5 6.9 7.5 7.5-4 .6-6.9 3.5-7.5 7.5-.6-4-3.5-6.9-7.5-7.5 4-.6 6.9-3.5 7.5-7.5Z" />
    </svg>
  );
}

function PieIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 3v7l5 4.9" />
    </svg>
  );
}
