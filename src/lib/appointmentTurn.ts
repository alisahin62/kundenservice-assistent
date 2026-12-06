// Eine Runde im Terminmodus (DECISIONS.md 030, 033): Das LLM füllt nur den Entwurf aus,
// alle Texte an den Patienten sind fest und kommen vom Server. Der „Tool-Call“ läuft über
// Structured Output: Das Modell muss JSON nach diesem Schema liefern, die Form ist erzwungen.
import { z } from "zod";
import {
  buildFollowUp,
  checkDraft,
  isGrounded,
  REASONS,
  validFields,
  type AppointmentDraft,
  type DraftField,
} from "./appointment";
import type { ChatMessage, ChatProvider } from "./llm/chat";
import { EMERGENCY_TEXT } from "./rag/answer";
import { detectEmergency } from "./rag/emergency";
import { detectEmergencyLlm } from "./rag/emergencyLlm";

/** Längere Gespräche im Terminmodus braucht es nicht; begrenzt auch die Prompt-Länge. */
export const MAX_APPOINTMENT_HISTORY = 12;

/** Für fehlende Angaben, damit das Modell nicht raten muss. Gilt als fehlend und wird erfragt. */
const UNKNOWN = "unbekannt";
const text = (description: string) => z.string().describe(`${description}, unbekannt = nicht gesagt`);

// Ohne Beispielwerte: Das Modell übernahm sonst das Beispiel statt der Angabe des Patienten.
// Alle Felder sind Pflicht: Mit optionalen Feldern ließ das Modell den Patientenstatus auch dann
// weg, wenn er genannt war, und fragte endlos nach. Fehlendes heißt jetzt „unbekannt“.
// Änderungen erst mit npm run eval:tool prüfen.
const LlmDraftSchema = z
  .object({
    name: text("Vor- und Nachname des Patienten"),
    kontakt: text("Telefonnummer oder E-Mail-Adresse"),
    patientenstatus: z
      .enum(["neu", "bestehend", UNKNOWN])
      .describe("neu = noch nie in der Praxis, bestehend = schon Patient, unbekannt = nicht gesagt"),
    versicherung: z
      .enum(["gesetzlich", "privat", UNKNOWN])
      .describe("Art der Krankenversicherung, unbekannt = nicht gesagt"),
    grund: z
      .enum([...REASONS, UNKNOWN])
      .describe("Kategorie des Termins. Keine Beschwerden oder Diagnosen übernehmen, nur die Kategorie."),
    wunschzeitraum: text("Nur der gewünschte Zeitraum, keine Beschwerden"),
  });

export const APPOINTMENT_JSON_SCHEMA: Record<string, unknown> = z.toJSONSchema(LlmDraftSchema);
delete APPOINTMENT_JSON_SCHEMA.$schema;

export const APPOINTMENT_SYSTEM_PROMPT = [
  "Du nimmst Terminanfragen für eine Hausarztpraxis auf.",
  "Trage alle Angaben ein, die der Patient im ganzen Gespräch genannt hat.",
  "Setze Felder, die der Patient nicht genannt hat, auf unbekannt. Erfinde nichts.",
  "Übernimm keine Beschwerden, Symptome oder Diagnosen. Ordne beim Grund nur die Kategorie zu.",
].join("\n");

export const DRAFT_TEXT = "Bitte prüfen Sie Ihre Angaben. Stimmt alles, schicken Sie die Anfrage mit „Bestätigen“ ab.";

export type AppointmentReply =
  | { type: "emergency"; text: string }
  | { type: "appointment_question"; text: string }
  | { type: "appointment_draft"; text: string; draft: AppointmentDraft };

/**
 * Das ganze Gespräch als eine Nachricht: Mit einzelnen Nachrichten verlor qwen2.5
 * Angaben aus früheren Nachrichten (LEARNINGS.md), wie schon bei Folgefragen in Phase 3.
 */
export function buildAppointmentMessages(history: ChatMessage[]): ChatMessage[] {
  const transcript = history
    .slice(-MAX_APPOINTMENT_HISTORY)
    .map((m) => `${m.role === "user" ? "Patient" : "Praxis"}: ${m.content}`)
    .join("\n");
  return [
    { role: "system", content: APPOINTMENT_SYSTEM_PROMPT },
    { role: "user", content: `Bisheriges Gespräch:\n${transcript}` },
  ];
}

/** Die Felder, die der Server aus dem Gespräch übernimmt. Auch für die Tool-Eval. */
export async function extractFields(history: ChatMessage[], chat: ChatProvider): Promise<Partial<AppointmentDraft>> {
  const raw = await chat.completeJson(buildAppointmentMessages(history), APPOINTMENT_JSON_SCHEMA);
  // Kaputtes JSON zählt als leerer Entwurf. Freitext des LLM zeigen wir nie.
  let parsed: unknown = {};
  try {
    parsed = JSON.parse(raw);
  } catch {}
  const fields = validFields(parsed);
  // Nur Werte übernehmen, die in den Nachrichten des Patienten belegt sind, nie in denen der Praxis.
  const patientMessages = history.filter((m) => m.role === "user").map((m) => m.content);
  for (const [field, value] of Object.entries(fields) as [DraftField, string][]) {
    if (!isGrounded(field, value, patientMessages)) delete fields[field];
  }
  return fields;
}

export async function appointmentTurn(
  history: ChatMessage[],
  chat: ChatProvider,
  options: { emergencyLlm?: boolean } = {},
): Promise<AppointmentReply> {
  const lastUser = history.findLast((m) => m.role === "user");
  if (lastUser && detectEmergency(lastUser.content)) return { type: "emergency", text: EMERGENCY_TEXT };

  // Zweite Notfallstufe (DECISIONS.md 049) gleichzeitig mit dem Ausfüllen des Entwurfs.
  const [fields, llmCheck] = await Promise.all([
    extractFields(history, chat),
    lastUser && options.emergencyLlm !== false ? detectEmergencyLlm(lastUser.content, chat) : undefined,
  ]);
  if (llmCheck?.emergency) return { type: "emergency", text: EMERGENCY_TEXT };

  const check = checkDraft(fields);

  if (!check.complete) return { type: "appointment_question", text: buildFollowUp(check.missing) };
  return { type: "appointment_draft", text: DRAFT_TEXT, draft: check.draft };
}
