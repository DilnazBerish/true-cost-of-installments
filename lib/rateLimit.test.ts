// Проверка «турникета» для запросов к ИИ. Время подставляем сами — ждать минуту не нужно.
import { describe, expect, test } from "vitest";
import { clientIp, createRateLimiter, isSameOrigin } from "./rateLimit";

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

describe("лимит запросов", () => {
  test("5 запросов в минуту проходят, 6-й — нет", () => {
    const limiter = createRateLimiter({ perMinute: 5, perDay: 30, globalPerDay: 300 });
    for (let i = 0; i < 5; i++) expect(limiter.check("1.1.1.1", i * 1000).ok).toBe(true);
    const sixth = limiter.check("1.1.1.1", 5000);
    expect(sixth).toEqual({ ok: false, scope: "minute", retryAfterSec: 55 });
  });

  test("через минуту снова можно", () => {
    const limiter = createRateLimiter({ perMinute: 5, perDay: 30, globalPerDay: 300 });
    for (let i = 0; i < 5; i++) limiter.check("1.1.1.1", 0);
    expect(limiter.check("1.1.1.1", MIN).ok).toBe(true);
  });

  test("у разных адресов — свои счётчики", () => {
    const limiter = createRateLimiter({ perMinute: 1, perDay: 30, globalPerDay: 300 });
    expect(limiter.check("1.1.1.1", 0).ok).toBe(true);
    expect(limiter.check("1.1.1.1", 0).ok).toBe(false);
    expect(limiter.check("2.2.2.2", 0).ok).toBe(true);
  });

  test("не больше 30 в сутки с одного адреса", () => {
    const limiter = createRateLimiter({ perMinute: 5, perDay: 30, globalPerDay: 300 });
    for (let i = 0; i < 30; i++) expect(limiter.check("1.1.1.1", i * MIN).ok).toBe(true);
    const next = limiter.check("1.1.1.1", 30 * MIN);
    expect(next.ok).toBe(false);
    if (!next.ok) expect(next.scope).toBe("day");
    expect(limiter.check("1.1.1.1", DAY).ok).toBe(true); // через сутки от первого — снова можно
  });

  test("общий потолок на всех", () => {
    const limiter = createRateLimiter({ perMinute: 5, perDay: 30, globalPerDay: 3 });
    expect(limiter.check("a", 0).ok).toBe(true);
    expect(limiter.check("b", 0).ok).toBe(true);
    expect(limiter.check("c", 0).ok).toBe(true);
    const d = limiter.check("d", 0);
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.scope).toBe("global");
  });

  test("отказ не засчитывается как запрос", () => {
    const limiter = createRateLimiter({ perMinute: 1, perDay: 30, globalPerDay: 300 });
    limiter.check("1.1.1.1", 0);
    for (let i = 0; i < 10; i++) limiter.check("1.1.1.1", 1000);
    expect(limiter.check("1.1.1.1", MIN).ok).toBe(true);
  });

  test("память ограничена: самые старые адреса забываются", () => {
    const limiter = createRateLimiter({ perMinute: 1, perDay: 30, globalPerDay: 1000, maxKeys: 2 });
    limiter.check("a", 0);
    limiter.check("b", 0);
    limiter.check("c", 0); // «a» забыт
    expect(limiter.check("a", 0).ok).toBe(true);
  });
});

describe("адрес и источник запроса", () => {
  const req = (headers: Record<string, string>) => new Request("http://localhost/api/explain", { headers });

  test("адрес берётся из x-forwarded-for (первый)", () => {
    expect(clientIp(req({ "x-forwarded-for": "5.5.5.5, 10.0.0.1" }))).toBe("5.5.5.5");
    expect(clientIp(req({ "x-real-ip": "6.6.6.6" }))).toBe("6.6.6.6");
    expect(clientIp(req({}))).toBe("unknown");
  });

  test("свой сайт — можно, чужой или без Origin — нельзя", () => {
    expect(isSameOrigin(req({ origin: "http://localhost:3000", host: "localhost:3000" }))).toBe(true);
    expect(isSameOrigin(req({ origin: "https://evil.example", host: "localhost:3000" }))).toBe(false);
    expect(isSameOrigin(req({ host: "localhost:3000" }))).toBe(false);
    expect(isSameOrigin(req({ origin: "https://app.vercel.app", "x-forwarded-host": "app.vercel.app", host: "internal" }))).toBe(true);
  });
});
