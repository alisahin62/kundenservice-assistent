// Bewertung der Terminanfrage-Extraktion (DECISIONS.md 032).
import { z } from "zod";
import {
  buildFollowUp,
  CHANGE_TEXT,
  START_TEXT,
  type AppointmentDraft,
  type DraftField,
} from "@/lib/appointment";
import { DRAFT_TEXT } from "@/lib/appointmentTurn";
import type { ChatMessage } from "@/lib/llm/chat";

export const ToolCaseSchema = z.object({
  id: z.string(),
  beschreibung: z.string(),
  turns: z.array(z.string()).min(1),
  expected: z.record(z.string(), z.string()),
  forbidden: z.array(z.string()).optional(),
});
export const ToolCasesSchema = z.array(ToolCaseSchema);
export type ToolCase = z.infer<typeof ToolCaseSchema>;

/**
 * Baut den Verlauf so, wie ihn das Widget schickt: zuerst der Starttext, dann abwechselnd
 * Patient und Praxis. Praxis-Zeilen verweisen auf die festen Texte.
 */
export function toAppointmentHistory(turns: string[]): ChatMessage[] {
  const history: ChatMessage[] = [{ role: "assistant", content: START_TEXT }];
  for (const turn of turns) {
    if (turn.startsWith("@frage:")) {
      history.push({ role: "assistant", content: buildFollowUp(turn.slice(7).split(",") as DraftField[]) });
    } else if (turn === "@entwurf") {
      history.push({ role: "assistant", content: DRAFT_TEXT });
    } else if (turn === "@aendern") {
      history.push({ role: "assistant", content: CHANGE_TEXT });
    } else {
      history.push({ role: "user", content: turn });
    }
  }
  return history;
}

const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, "");

/** Freitext zählt als richtig, wenn er den erwarteten Text enthält; Telefonnummern nach Ziffern. */
export function fieldMatches(field: DraftField, actual: string, expected: string): boolean {
  if (field === "kontakt" && !expected.includes("@")) {
    return actual.replace(/\D/g, "") === expected.replace(/\D/g, "");
  }
  if (field === "name" || field === "kontakt" || field === "wunschzeitraum") {
    return normalize(actual).includes(normalize(expected));
  }
  return actual === expected;
}

export interface ToolCaseScore {
  korrekt: DraftField[];
  falsch: DraftField[];
  fehlt: DraftField[];
  erfunden: DraftField[];
  /** Verbotene Begriffe (Beschwerden, Diagnosen), die in einem Feld gelandet sind. */
  uebernommen: string[];
}

export function scoreToolCase(c: ToolCase, actual: Partial<AppointmentDraft>): ToolCaseScore {
  const score: ToolCaseScore = { korrekt: [], falsch: [], fehlt: [], erfunden: [], uebernommen: [] };
  const fields = new Set([...Object.keys(c.expected), ...Object.keys(actual)] as DraftField[]);
  for (const field of fields) {
    const want = c.expected[field];
    const got = actual[field];
    if (want === undefined) score.erfunden.push(field);
    else if (got === undefined) score.fehlt.push(field);
    else if (fieldMatches(field, got, want)) score.korrekt.push(field);
    else score.falsch.push(field);
  }
  const values = Object.values(actual).join(" ").toLowerCase();
  score.uebernommen = (c.forbidden ?? []).filter((word) => values.includes(word));
  return score;
}
