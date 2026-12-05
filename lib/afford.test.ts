// Проверка «Могу ли я себе это позволить?». Запуск: npm test

import { describe, expect, test } from "vitest";
import { affordSignal, budgetShare } from "./afford";

describe("доля платежа в бюджете", () => {
  test("64 225 ₸ при бюджете 350 000 ₸ → 18,4%", () => {
    expect(budgetShare(64225, 350000)).toBe(18.4);
  });

  test("50 000 ₸ при бюджете 250 000 ₸ → ровно 20%", () => {
    expect(budgetShare(50000, 250000)).toBe(20);
  });

  test("платёж больше бюджета → больше 100%", () => {
    expect(budgetShare(143017, 100000)).toBe(143);
  });
});

describe("сигнал: <20% комфортно, 20–35% осторожно, >35% рискованно", () => {
  test.each([
    [0, "comfortable"],
    [19.9, "comfortable"],
    [20, "careful"],
    [27.5, "careful"],
    [35, "careful"],
    [35.1, "risky"],
    [143, "risky"],
  ] as const)("%d%% → %s", (share, signal) => {
    expect(affordSignal(share)).toBe(signal);
  });

  test("19,96% округляется до 20,0% — и сигнал тоже «осторожно», как видно на экране", () => {
    const share = budgetShare(19960, 100000); // 19,96%
    expect(share).toBe(20);
    expect(affordSignal(share)).toBe("careful");
  });
});
