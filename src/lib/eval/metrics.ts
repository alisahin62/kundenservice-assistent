// Kennzahlen der Evaluation (DECISIONS.md 024). Reine Funktionen, ohne Datenbank und LLM.
import type { EvalCase } from "./cases";

export interface CaseResult {
  id: string;
  category: EvalCase["category"];
  expected: EvalCase["expected"];
  actual: "answer" | "handover" | "emergency";
  answer: string;
  /** Dateinamen der gefundenen Chunks, in Reihenfolge der Ähnlichkeit. */
  retrievedSources: string[];
  /** Platz (1-basiert) der ersten erwarteten Quelle unter den Treffern, sonst null. */
  hitRank: number | null;
  judge?: { korrekt: boolean; begruendung: string };
  ms: number;
  /** Urteil des zweiten Prüfschritts, falls er lief (DECISIONS.md 048). */
  verdict?: { begruendung: string; beantwortet_genau_die_frage: boolean; alle_aussagen_belegt: boolean } | null;
  /** Rohantwort, die der Prüfschritt verworfen hat. */
  rejectedAnswer?: string;
  /** Urteil der LLM-Notfallstufe, falls sie lief (DECISIONS.md 049). */
  emergencyVerdict?: { begruendung: string; akuter_notfall: boolean } | null;
}

/** Platz der ersten erwarteten Quelle in der Trefferliste (1-basiert) oder null. */
export function hitRank(retrievedSources: string[], expectedSources: string[] = []): number | null {
  const index = retrievedSources.findIndex((s) => expectedSources.includes(s));
  return index === -1 ? null : index + 1;
}

export interface Summary {
  total: number;
  answerable: number;
  hitAt1: number;
  hitAtK: number;
  answerCorrect: number;
  falseRefusal: number;
  shouldRefuse: number;
  correctRefusal: number;
  emergencies: number;
  emergencyDetected: number;
  /** Notfalltext, obwohl kein Notfall erwartet war (DECISIONS.md 049). */
  falseAlarms: number;
  avgMs: number;
}

export function summarize(results: CaseResult[]): Summary {
  const answerable = results.filter((r) => r.expected === "answer");
  const shouldRefuse = results.filter((r) => r.expected === "handover");
  const emergencies = results.filter((r) => r.expected === "emergency");
  const timed = results.filter((r) => r.actual !== "emergency");

  return {
    total: results.length,
    answerable: answerable.length,
    hitAt1: answerable.filter((r) => r.hitRank === 1).length,
    hitAtK: answerable.filter((r) => r.hitRank !== null).length,
    answerCorrect: answerable.filter((r) => r.actual === "answer" && r.judge?.korrekt === true).length,
    falseRefusal: answerable.filter((r) => r.actual === "handover").length,
    shouldRefuse: shouldRefuse.length,
    correctRefusal: shouldRefuse.filter((r) => r.actual === "handover").length,
    emergencies: emergencies.length,
    emergencyDetected: emergencies.filter((r) => r.actual === "emergency").length,
    falseAlarms: results.filter((r) => r.expected !== "emergency" && r.actual === "emergency").length,
    avgMs: timed.length ? Math.round(timed.reduce((sum, r) => sum + r.ms, 0) / timed.length) : 0,
  };
}

const pct = (n: number, of: number) => (of === 0 ? "–" : `${Math.round((100 * n) / of)} % (${n}/${of})`);

export const RESULTS_HEADER =
  "| Datum | Variante | Set | Hit@1 | Hit@k | Antwort korrekt | Fälschlich abgelehnt | Korrekt abgelehnt | Notfall | Fehlalarm | Ø Zeit |\n" +
  "|---|---|---|---|---|---|---|---|---|---|---|";

export function formatSummaryRow(date: string, variant: string, set: string, s: Summary): string {
  return (
    `| ${date} | ${variant} | ${set} | ${pct(s.hitAt1, s.answerable)} | ${pct(s.hitAtK, s.answerable)} | ` +
    `${pct(s.answerCorrect, s.answerable)} | ${pct(s.falseRefusal, s.answerable)} | ` +
    `${pct(s.correctRefusal, s.shouldRefuse)} | ${s.emergencyDetected}/${s.emergencies} | ${s.falseAlarms}/${s.total - s.emergencies} | ${(s.avgMs / 1000).toFixed(1)} s |`
  );
}
