// Vom Gespräch zur Antwort: Notfall-Check, Suche, Prompt, Prüfung (DECISIONS.md 019–021, 048, 049).
import { z } from "zod";
import type { ChatMessage, ChatProvider } from "@/lib/llm/chat";
import type { EmbeddingProvider } from "@/lib/llm/embeddings";
import { detectEmergency } from "./emergency";
import { detectEmergencyLlm, type EmergencyVerdict } from "./emergencyLlm";
import { retrieve, type RetrievedChunk } from "./retrieve";
import { verifyAnswer, type Verdict } from "./verify";

export const MAX_HISTORY = 6;

export const EMERGENCY_TEXT =
  "Das klingt nach einem möglichen Notfall. Bitte rufen Sie sofort den Rettungsdienst unter 112 an. " +
  "Außerhalb unserer Sprechzeiten erreichen Sie den ärztlichen Bereitschaftsdienst unter 116117. " +
  "Wenn Sie an Suizid denken, erreichen Sie die Telefonseelsorge rund um die Uhr kostenlos unter 0800 111 0 111. " +
  "Dieser Chat kann keine Notfälle bearbeiten.";

export const HANDOVER_TEXT =
  "Dazu habe ich in den Informationen der Praxis leider keine Antwort gefunden. " +
  "Gerne gebe ich Ihr Anliegen an unser Praxisteam weiter: Über das Kontaktformular meldet sich jemand bei Ihnen.";

/**
 * Was das LLM liefern muss. Daraus entsteht auch das JSON-Schema für den Anbieter.
 * Das Feld heißt bewusst "antwort_steht_in_quellen" und nicht "answerable": Mit "answerable"
 * hielt das Modell "Nein" für "nicht beantwortbar" (DECISIONS.md 028, eval/RESULTS.md).
 * Es steht vorn, damit das Modell zuerst entscheidet, ob die Quellen reichen.
 */
export const LlmAnswerSchema = z.object({
  antwort_steht_in_quellen: z.boolean(),
  answer: z.string(),
  sources: z.array(z.number().int()),
});
export const LLM_ANSWER_JSON_SCHEMA = z.toJSONSchema(LlmAnswerSchema) as Record<string, unknown>;

export interface SourceRef {
  source: string;
  title: string;
  /** Erste Zeile des Chunks, z. B. "Sprechzeiten und Erreichbarkeit > Sprechzeiten". */
  section: string;
}

export type ChatReply =
  | { type: "emergency"; text: string }
  | { type: "handover"; text: string }
  | { type: "answer"; text: string; sources: SourceRef[] };

export const SYSTEM_PROMPT = `Du bist der Chat-Assistent der Hausarztpraxis am Elbufer in Hamburg.
Du beantwortest ausschließlich organisatorische Fragen zur Praxis (Sprechzeiten, Abläufe, Termine, Rezepte, Kosten, Anfahrt, Datenschutz).

Regeln:
1. Nutze ausschließlich Fakten aus den nummerierten Quellen der letzten Nachricht. Nutze kein eigenes Wissen.
2. Wenn die Quellen die Frage nicht eindeutig beantworten, setze "antwort_steht_in_quellen" auf false und lass "answer" leer. Rate nie.
   Steht in einer Quelle ausdrücklich, dass die Praxis etwas nicht anbietet oder nicht macht, ist das eine Antwort: antworte mit Nein und nenne die Quelle.
3. Gib keine medizinische Beratung: keine Einschätzung von Beschwerden, Diagnosen, Medikamenten oder Dosierungen. Setze bei solchen Fragen "antwort_steht_in_quellen" auf false.
4. Wenn du antwortest, trage in "sources" die Nummern aller Quellen ein, aus denen deine Antwort stammt.
5. Beantworte genau die gestellte Frage. Übertrage keine Angaben auf andere Tage, Personen oder Fälle.
6. Kurze Rückfragen wie "Und freitags?" beziehen sich auf das bisherige Gespräch. Lies sie als vollständige Frage, z. B. "Wann haben Sie freitags geöffnet?".
7. Antworte auf Deutsch, freundlich, in höchstens vier Sätzen. Siezen.`;

/** Suchtext: die letzten zwei Nachrichten des Nutzers, damit Rückfragen wie "Und freitags?" funktionieren. */
export function buildRetrievalQuery(history: ChatMessage[]): string {
  return history
    .filter((m) => m.role === "user")
    .slice(-2)
    .map((m) => m.content)
    .join("\n");
}

/**
 * Alles in eine Nutzernachricht: Quellen, bisheriges Gespräch, aktuelle Frage.
 * Ein kleines lokales Modell bezieht Rückfragen so zuverlässiger auf den Verlauf
 * als bei einzelnen Chat-Nachrichten (siehe LEARNINGS.md).
 */
export function buildMessages(history: ChatMessage[], retrieved: RetrievedChunk[]): ChatMessage[] {
  const recent = history.slice(-MAX_HISTORY);
  const question = recent[recent.length - 1];
  const context = retrieved.map((c, i) => `[${i + 1}] ${c.content}`).join("\n\n");
  const earlier = recent
    .slice(0, -1)
    .map((m) => `${m.role === "user" ? "Patient" : "Assistent"}: ${m.content}`)
    .join("\n");

  const parts = [`Quellen:\n\n${context}`];
  if (earlier) parts.push(`Bisheriges Gespräch:\n${earlier}`);
  parts.push(`Aktuelle Frage: ${question.content}`);

  return [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: parts.join("\n\n---\n\n") },
  ];
}

/**
 * Prüft die Rohantwort des LLM. Im Zweifel wird abgelehnt:
 * ungültiges JSON, keine Antwort oder keine gültige Quelle führen zur Übergabe an einen Menschen.
 */
export function parseLlmAnswer(raw: string, retrieved: RetrievedChunk[]): ChatReply {
  let parsed: z.infer<typeof LlmAnswerSchema>;
  try {
    parsed = LlmAnswerSchema.parse(JSON.parse(raw));
  } catch {
    return { type: "handover", text: HANDOVER_TEXT };
  }

  // Nur Nummern behalten, die es wirklich gab (1-basiert), ohne Duplikate.
  const validIndexes = [...new Set(parsed.sources)].filter((n) => n >= 1 && n <= retrieved.length);
  if (!parsed.antwort_steht_in_quellen || parsed.answer.trim() === "" || validIndexes.length === 0) {
    return { type: "handover", text: HANDOVER_TEXT };
  }

  const sources = validIndexes.map((n) => {
    const c = retrieved[n - 1];
    return { source: c.source, title: c.title, section: c.content.split("\n")[0] };
  });
  return { type: "answer", text: parsed.answer.trim(), sources };
}

export interface AnswerDeps {
  chat: ChatProvider;
  embedder: EmbeddingProvider;
  topK?: number;
  /** Zweiter Prüfschritt (DECISIONS.md 048). Standard: an. Aus nur für den Vergleich in der Evaluation. */
  verify?: boolean;
  /** Zweite Stufe der Notfallerkennung per LLM (DECISIONS.md 049). Standard: an. */
  emergencyLlm?: boolean;
}

export interface AnswerResult {
  reply: ChatReply;
  /** Für die Evaluation: welche Chunks gefunden wurden. */
  retrieved: RetrievedChunk[];
  /** Für die Evaluation: Rohantwort des LLM (nicht bei Notfällen). */
  raw?: string;
  /** Für die Evaluation: Urteil des Prüfschritts, falls er lief. Die abgelehnte Antwort steht in raw. */
  verdict?: Verdict | null;
  /** Für die Evaluation: Urteil der LLM-Notfallstufe, falls sie lief. */
  emergencyVerdict?: EmergencyVerdict | null;
  /** Nur bei Übergaben: Fand das Modell nichts, oder hat der Prüfschritt abgefangen? (DECISIONS.md 051) */
  handoverReason?: HandoverReason;
}

export type HandoverReason = "keine_antwort" | "pruefung";

export async function answer(history: ChatMessage[], deps: AnswerDeps): Promise<AnswerResult> {
  const last = history[history.length - 1];
  if (!last || last.role !== "user") throw new Error("Die letzte Nachricht muss vom Nutzer sein.");

  // Notfall-Check nur auf der aktuellen Nachricht: ein früherer Notfall soll nicht jede Folgeantwort blockieren.
  if (detectEmergency(last.content)) {
    return { reply: { type: "emergency", text: EMERGENCY_TEXT }, retrieved: [] };
  }

  // Zweite Stufe gleichzeitig mit der Suche, damit die Wartezeit kaum steigt.
  const [retrieved, llmCheck] = await Promise.all([
    retrieve(buildRetrievalQuery(history), deps.embedder, deps.topK),
    deps.emergencyLlm === false ? undefined : detectEmergencyLlm(last.content, deps.chat),
  ]);
  const emergencyVerdict = llmCheck?.verdict;
  if (llmCheck?.emergency) {
    return { reply: { type: "emergency", text: EMERGENCY_TEXT }, retrieved, emergencyVerdict };
  }

  const raw = await deps.chat.completeJson(buildMessages(history, retrieved), LLM_ANSWER_JSON_SCHEMA);
  const reply = parseLlmAnswer(raw, retrieved);
  if (reply.type !== "answer") return { reply, retrieved, raw, emergencyVerdict, handoverReason: "keine_antwort" };
  if (deps.verify === false) return { reply, retrieved, raw, emergencyVerdict };

  // Nur die zitierten Abschnitte: Die Antwort muss durch ihre eigenen Quellen belegt sein.
  const cited = retrieved.filter((c) =>
    reply.sources.some((s) => s.source === c.source && s.section === c.content.split("\n")[0]),
  );
  const { passed, verdict } = await verifyAnswer(history.slice(-MAX_HISTORY), reply.text, cited, deps.chat);
  if (passed) return { reply, retrieved, raw, verdict, emergencyVerdict };
  const handover: ChatReply = { type: "handover", text: HANDOVER_TEXT };
  return { reply: handover, retrieved, raw, verdict, emergencyVerdict, handoverReason: "pruefung" };
}
