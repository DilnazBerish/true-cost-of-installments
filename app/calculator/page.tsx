import type { Metadata } from "next";
import Calculator from "@/components/Calculator";

export const metadata: Metadata = {
  title: "Калькулятор — Настоящая цена рассрочки",
};

// Страница калькулятора: http://localhost:3000/calculator
// Внутри два экрана — «Ваши предложения» и «Результат» (переключаются без перезагрузки).
export default function CalculatorPage() {
  return (
    <main className="pt-6 pb-4">
      <Calculator />
    </main>
  );
}
