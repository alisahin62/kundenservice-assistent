import { describe, expect, it } from "vitest";
import { cutoffDate, DEFAULT_RETENTION_DAYS, retentionDays } from "./retention";

describe("retentionDays", () => {
  it("nimmt 7 Tage, wenn nichts gesetzt ist", () => {
    expect(retentionDays(undefined)).toBe(DEFAULT_RETENTION_DAYS);
    expect(retentionDays("")).toBe(7);
  });

  it("übernimmt gültige Werte", () => {
    expect(retentionDays("1")).toBe(1);
    expect(retentionDays("30")).toBe(30);
    expect(retentionDays("90")).toBe(90);
  });

  it.each(["0", "-3", "91", "7.5", "sieben", "365"])("bricht bei %s ab", (raw) => {
    expect(() => retentionDays(raw)).toThrow(/RETENTION_DAYS/);
  });
});

describe("cutoffDate", () => {
  it("liegt genau die Frist vor jetzt", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    expect(cutoffDate(7, now).toISOString()).toBe("2026-12-03T12:00:00.000Z");
  });
});
