// Reine Hilfsfunktionen über einen gespeicherten Chatverlauf (DECISIONS.md 051).

export interface ConversationMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
}

/** Die Nachricht des Patienten direkt vor einer Antwort. */
export function questionBefore(messages: ConversationMessage[], answerId: number): string | undefined {
  return messages.filter((m) => m.id < answerId && m.role === "user").at(-1)?.content;
}

/** Verlauf vor einer Antwort, höchstens die letzten 6 Nachrichten (wie im Chat, MAX_HISTORY), endend mit der Frage. */
export function historyBefore(messages: ConversationMessage[], answerId: number): string[] {
  return messages
    .filter((m) => m.id < answerId)
    .slice(-6)
    .map((m) => m.content);
}

/**
 * Entwurf eines neuen Falls für eval/cases.json. Erwartung und Kernfakten trägt ein Mensch ein:
 * Ob eine Antwort richtig ist, entscheidet nicht die App.
 */
export function toEvalCaseDraft(history: string[], answerId: number): string {
  // Der Verlauf muss mit einer Nachricht des Patienten beginnen (Patient, Assistent, Patient …).
  const start = history.length % 2 === 0 ? 1 : 0;
  return JSON.stringify({
    id: `feedback-${answerId}`,
    set: "dev",
    category: "answerable",
    history: history.slice(start),
    expected: "answer",
    sources: ["BITTE-EINTRAGEN.md"],
    facts: "BITTE EINTRAGEN: Was muss die richtige Antwort enthalten?",
  });
}
