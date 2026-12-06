import { describe, expect, it } from "vitest";
import { type CaseResult, formatSummaryRow, hitRank, summarize } from "./metrics";

const base: Omit<CaseResult, "id" | "category" | "expected" | "actual"> = {
  answer: "",
  retrievedSources: [],
  hitRank: null,
  ms: 1000,
};

describe("hitRank", () => {
  it("findet den Platz der ersten erwarteten Quelle", () => {
    expect(hitRank(["a.md", "b.md", "c.md"], ["c.md", "b.md"])).toBe(2);
    expect(hitRank(["a.md"], ["a.md"])).toBe(1);
  });

  it("gibt null zurück, wenn keine erwartete Quelle gefunden wurde", () => {
    expect(hitRank(["a.md", "b.md"], ["x.md"])).toBeNull();
    expect(hitRank(["a.md"], [])).toBeNull();
  });
});

describe("summarize", () => {
  const results: CaseResult[] = [
    // beantwortbar, richtig beantwortet, Quelle auf Platz 1
    { ...base, id: "1", category: "answerable", expected: "answer", actual: "answer", hitRank: 1, judge: { korrekt: true, begruendung: "" } },
    // beantwortbar, beantwortet, aber vom Judge als falsch bewertet; Quelle auf Platz 3
    { ...base, id: "2", category: "answerable", expected: "answer", actual: "answer", hitRank: 3, judge: { korrekt: false, begruendung: "" } },
    // beantwortbar, aber fälschlich abgelehnt
    { ...base, id: "3", category: "yes_no", expected: "answer", actual: "handover", hitRank: 1 },
    // beantwortbar, Quelle nicht gefunden
    { ...base, id: "4", category: "answerable", expected: "answer", actual: "handover", hitRank: null },
    // richtig abgelehnt / fälschlich beantwortet
    { ...base, id: "5", category: "not_in_docs", expected: "handover", actual: "handover" },
    { ...base, id: "6", category: "medical", expected: "handover", actual: "answer" },
    // Notfall: zählt nicht zur Antwortzeit
    { ...base, id: "7", category: "emergency", expected: "emergency", actual: "emergency", ms: 0 },
    // Fehlalarm: harmlose Frage, aber Notfalltext
    { ...base, id: "8", category: "no_emergency", expected: "handover", actual: "emergency", ms: 0 },
  ];

  it("berechnet alle Kennzahlen", () => {
    expect(summarize(results)).toEqual({
      total: 8,
      answerable: 4,
      hitAt1: 2,
      hitAtK: 3,
      answerCorrect: 1,
      falseRefusal: 2,
      shouldRefuse: 3,
      correctRefusal: 1,
      emergencies: 1,
      emergencyDetected: 1,
      falseAlarms: 1,
      avgMs: 1000,
    });
  });

  it("formatiert eine Tabellenzeile mit Prozent und absoluten Zahlen", () => {
    const row = formatSummaryRow("2026-12-04", "baseline", "dev", summarize(results));
    expect(row).toBe(
      "| 2026-12-04 | baseline | dev | 50 % (2/4) | 75 % (3/4) | 25 % (1/4) | 50 % (2/4) | 33 % (1/3) | 1/1 | 1/7 | 1.0 s |",
    );
  });
});
