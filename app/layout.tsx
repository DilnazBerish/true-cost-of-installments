import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import "./globals.css";
import { FEEDBACK_URL } from "@/lib/feedback";

// Fredoka — заголовки, большие числа, кнопки (у шрифта нет кириллицы, см. globals.css)
const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  // Без «запасного» Arial: иначе русские буквы рисовались бы Arial, а не Nunito
  adjustFontFallback: false,
});

// Nunito — всё остальное, с кириллицей
const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin", "cyrillic"],
});

export const metadata: Metadata = {
  title: "Настоящая цена рассрочки",
  description: "Сравните рассрочки и кредиты и увидьте реальную переплату.",
};

export const viewport: Viewport = {
  themeColor: "#141416",
  // Сообщаем браузерам, что сайт уже тёмный. Next.js сам добавит <meta name="color-scheme" content="dark">.
  // Без этого Samsung Internet и другие в тёмном режиме телефона «перекрашивают» наши цвета.
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`${fredoka.variable} ${nunito.variable} h-full antialiased`}>
      <body className="relative min-h-full overflow-x-hidden font-sans">
        <GlowBackground />
        <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col px-5">
          <div className="flex-1">{children}</div>
          <footer className="flex flex-col items-center gap-2 py-6 text-center text-xs text-hint">
            <span>Образовательный инструмент, не финансовый совет</span>
            {/* Открывается в новой вкладке; noopener — форма не получит доступа к нашей вкладке */}
            <a
              href={FEEDBACK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-hint/40 underline-offset-4 hover:text-label"
            >
              Оставить отзыв
            </a>
          </footer>
        </div>
      </body>
    </html>
  );
}

// Мягкие светящиеся круги и тонкие кольца на фоне — как на макете.
// Свечение — плавный круговой градиент, а не размытие (blur): размытые слои
// мобильный Safari на iPhone иногда не рисует вовсе, а градиент показывает везде.
function GlowBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="absolute -top-48 -right-40 h-112 w-112 rounded-full bg-radial from-accent/12 to-transparent to-70%" />
      <div className="absolute top-1/2 -mt-16 -left-56 h-128 w-128 rounded-full bg-radial from-accent/8 to-transparent to-70%" />
      <div className="absolute -top-20 -right-20 h-72 w-72 rounded-full border border-accent/10" />
      <div className="absolute -top-4 -right-4 h-40 w-40 rounded-full border border-accent/[0.07]" />
      <div className="absolute -bottom-24 -left-16 h-64 w-64 rounded-full border border-accent/[0.07]" />
    </div>
  );
}
