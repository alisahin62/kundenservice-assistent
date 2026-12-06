import { describe, expect, it } from "vitest";
import {
  clientIp,
  DEFAULT_RATE_LIMIT_PER_HOUR,
  ipKey,
  rateLimitPerHour,
  rateLimitText,
  secondsUntilNextWindow,
  windowStart,
} from "./rateLimit";

describe("rateLimitPerHour", () => {
  it("nimmt den Standard, wenn nichts gesetzt ist", () => {
    expect(rateLimitPerHour(undefined)).toBe(DEFAULT_RATE_LIMIT_PER_HOUR);
    expect(rateLimitPerHour(" ")).toBe(DEFAULT_RATE_LIMIT_PER_HOUR);
  });
  it("übernimmt gültige Werte, 0 heißt aus", () => {
    expect(rateLimitPerHour("5")).toBe(5);
    expect(rateLimitPerHour("0")).toBe(0);
  });
  it("bricht bei falschen Werten ab", () => {
    for (const raw of ["-1", "2.5", "zwanzig", "99999"]) expect(() => rateLimitPerHour(raw)).toThrow();
  });
});

describe("clientIp", () => {
  it("nimmt den ersten Eintrag aus x-forwarded-for", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
  });
  it("fällt auf x-real-ip zurück, sonst auf einen festen Wert", () => {
    expect(clientIp(new Headers({ "x-real-ip": "203.0.113.8" }))).toBe("203.0.113.8");
    expect(clientIp(new Headers())).toBe("unbekannt");
  });
});

describe("ipKey", () => {
  it("enthält die IP nicht und hängt vom Schlüssel ab", () => {
    const key = ipKey("203.0.113.7", "geheim-a");
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).not.toContain("203");
    expect(key).toBe(ipKey("203.0.113.7", "geheim-a"));
    expect(key).not.toBe(ipKey("203.0.113.7", "geheim-b"));
  });
});

describe("Stundenfenster", () => {
  const now = new Date("2026-12-06T14:45:30Z");
  it("beginnt zur vollen Stunde", () => {
    expect(windowStart(now).toISOString()).toBe("2026-12-06T14:00:00.000Z");
  });
  it("rechnet die Wartezeit bis zum nächsten Fenster", () => {
    expect(secondsUntilNextWindow(now)).toBe(14 * 60 + 30);
  });
});

describe("rateLimitText", () => {
  it("nennt die Wartezeit in Minuten, mindestens eine", () => {
    expect(rateLimitText(10)).toContain("etwa 1 Minute erneut");
    expect(rateLimitText(870)).toContain("etwa 15 Minuten erneut");
    expect(rateLimitText(870)).toContain("040 66969 120");
  });
});
