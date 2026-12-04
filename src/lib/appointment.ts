// Terminanfrage: Schema, feste Rückfragen und Prüfung eines Entwurfs (DECISIONS.md 004, 029–031).
// Reine Funktionen ohne LLM und Datenbank.
import { z } from "zod";
import { isPhoneOrEmail } from "./contact";

export const REASONS = ["Vorsorge", "Impfung", "Rezept", "Akut", "Sonstiges"] as const;

/** Eine vollständige, gültige Terminanfrage. Gilt für den Tool-Aufruf und noch einmal beim Speichern. */
export const AppointmentDraftSchema = z.object({
  name: z.string().trim().min(2).max(100).describe("Vor- und Nachname des Patienten"),
  kontakt: z
    .string()
    .trim()
    .max(200)
    .refine(isPhoneOrEmail)
    .describe("Telefonnummer oder E-Mail-Adresse"),
  patientenstatus: z
    .enum(["neu", "bestehend"])
    .describe("neu = noch nie in der Praxis, bestehend = schon Patient"),
  versicherung: z.enum(["gesetzlich", "privat"]).describe("Art der Krankenversicherung"),
  grund: z
    .enum(REASONS)
    .describe("Kategorie des Termins. Keine Beschwerden oder Diagnosen übernehmen, nur die Kategorie."),
  wunschzeitraum: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .describe('Nur der gewünschte Zeitraum, z. B. "nächste Woche vormittags". Keine Beschwerden.'),
});
export type AppointmentDraft = z.infer<typeof AppointmentDraftSchema>;
export type DraftField = keyof AppointmentDraft;

/** Reihenfolge, in der fehlende Angaben erfragt werden. */
const FIELD_ORDER: DraftField[] = ["name", "kontakt", "patientenstatus", "versicherung", "grund", "wunschzeitraum"];

export const QUESTIONS: Record<DraftField, string> = {
  name: "Wie ist Ihr Vor- und Nachname?",
  kontakt: "Unter welcher Telefonnummer oder E-Mail-Adresse erreichen wir Sie?",
  patientenstatus: "Waren Sie schon einmal bei uns in Behandlung, oder kommen Sie zum ersten Mal?",
  versicherung: "Sind Sie gesetzlich oder privat versichert?",
  grund:
    "Worum geht es bei dem Termin: Vorsorge, Impfung, Rezept, akute Beschwerden oder etwas anderes? " +
    "Bitte nennen Sie keine Einzelheiten zu Beschwerden.",
  wunschzeitraum: "Wann würde es Ihnen passen, zum Beispiel „nächste Woche vormittags“?",
};

export const LABELS: Record<DraftField, string> = {
  name: "Name",
  kontakt: "Kontakt",
  patientenstatus: "Patient",
  versicherung: "Versicherung",
  grund: "Grund",
  wunschzeitraum: "Wunschzeitraum",
};

export const START_TEXT =
  "Gerne nehme ich Ihre Terminanfrage auf. Bitte nennen Sie mir Ihren Namen, wie wir Sie erreichen, " +
  "ob Sie schon bei uns Patient sind, Ihre Versicherung (gesetzlich oder privat), den Grund " +
  "(Vorsorge, Impfung, Rezept, akut oder Sonstiges) und Ihren Wunschzeitraum. " +
  "Bitte nennen Sie keine Einzelheiten zu Beschwerden.";

export const CHANGE_TEXT = "Was möchten Sie ändern? Schreiben Sie es einfach, z. B. „lieber Freitagvormittag“.";

export type DraftCheck =
  | { complete: true; draft: AppointmentDraft }
  | { complete: false; missing: DraftField[] };

/** Ein Wunschzeitraum muss nach Zeit klingen. Fängt Beschwerden ab, die im Feld landen ("seit drei Tagen"). */
const TIME_WORD =
  /montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|wochenende|woche|vormittag|nachmittag|morgen|mittag|abend|heute|januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember|monat|uhr|bald|schnell|möglich|sofort|egal|jederzeit|flexibel|\d/i;

/** Der Patient muss etwas zu seinem Status gesagt haben. Ohne Beleg setzte das LLM oft „neu“. */
const STATUS_CUE = /\bneu|\berst|noch nie|schon|bereits|bei ihnen|patient/i;

const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Prüft, ob ein Wert wirklich in den Nachrichten des Patienten steht (DECISIONS.md 030, Änderung).
 * Das LLM füllte sonst fehlende Felder mit erfundenen Standardwerten. Für Versicherung und Grund
 * gibt es keinen sicheren Wortbeleg (z. B. „AOK“ → gesetzlich); dort hilft nur „unbekannt“.
 */
export function isGrounded(field: DraftField, value: string, patientMessages: string[]): boolean {
  const texts = patientMessages.map(normalize);
  const v = normalize(value);
  switch (field) {
    case "name":
      return texts.some((t) => t.includes(v));
    case "kontakt": {
      if (v.includes("@")) return texts.some((t) => t.includes(v));
      const digits = v.replace(/\D/g, "");
      return texts.some((t) => t.replace(/\D/g, "").includes(digits));
    }
    case "wunschzeitraum": {
      const all = texts.join(" ");
      const words = v.match(/\p{L}{3,}/gu) ?? [];
      return TIME_WORD.test(v) && words.every((w) => all.includes(w));
    }
    case "patientenstatus":
      return texts.some((t) => STATUS_CUE.test(t));
    default:
      return true;
  }
}

/** Nur die gültigen Felder eines Tool-Aufrufs. Ungültige Werte fallen weg und werden erneut erfragt. */
export function validFields(args: unknown): Partial<AppointmentDraft> {
  const input = (typeof args === "object" && args !== null ? args : {}) as Record<string, unknown>;
  const valid: Partial<Record<DraftField, unknown>> = {};
  for (const field of FIELD_ORDER) {
    const result = AppointmentDraftSchema.shape[field].safeParse(input[field]);
    if (result.success) valid[field] = result.data;
  }
  return valid as Partial<AppointmentDraft>;
}

export function checkDraft(args: unknown): DraftCheck {
  const fields = validFields(args);
  const missing = FIELD_ORDER.filter((field) => fields[field] === undefined);
  if (missing.length > 0) return { complete: false, missing };
  return { complete: true, draft: fields as AppointmentDraft };
}

/** Feste Rückfrage für alle fehlenden Angaben, eine Zeile pro Angabe. */
export function buildFollowUp(missing: DraftField[]): string {
  if (missing.length === 1) return QUESTIONS[missing[0]];
  return ["Mir fehlen noch ein paar Angaben:", ...missing.map((f) => `• ${QUESTIONS[f]}`)].join("\n");
}

/**
 * Erkennt im normalen Chat, dass jemand einen Termin möchte, um den Button anzubieten.
 * Absichtlich großzügig ("Impftermin", "Terminabsage"): Ein Fehlalarm zeigt nur einen Button.
 */
export function mentionsAppointment(text: string): boolean {
  return /termin/i.test(text);
}
