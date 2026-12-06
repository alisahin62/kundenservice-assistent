// Daten für „Rückmeldungen“ und „Wissenslücken“ im Admin-Bereich (DECISIONS.md 051).
// Die Admin-Seiten prüfen den Zugang selbst (requireAdmin), bevor sie das hier aufrufen.
import "server-only";
import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { getDb } from "@/db";
import { chatMessages } from "@/db/schema";
import { type ConversationMessage, questionBefore, historyBefore } from "./conversation";

/** Höchstens so viele Übergaben gruppieren: Die Gruppierung vergleicht jede Frage mit jeder. */
export const MAX_GAP_QUESTIONS = 300;

async function messagesOfSessions(sessionIds: string[]): Promise<Map<string, ConversationMessage[]>> {
  const bySession = new Map<string, ConversationMessage[]>();
  if (sessionIds.length === 0) return bySession;
  const rows = await getDb()
    .select({
      id: chatMessages.id,
      sessionId: chatMessages.sessionId,
      role: chatMessages.role,
      content: chatMessages.content,
    })
    .from(chatMessages)
    .where(inArray(chatMessages.sessionId, sessionIds))
    .orderBy(chatMessages.id);
  for (const r of rows) {
    const list = bySession.get(r.sessionId) ?? [];
    list.push(r);
    bySession.set(r.sessionId, list);
  }
  return bySession;
}

export interface RatedAnswer {
  id: number;
  sessionId: string;
  createdAt: Date;
  answer: string;
  sources: string[];
  question: string;
  /** Verlauf bis einschließlich der Frage, für einen neuen Eval-Fall. */
  history: string[];
}

export async function loadFeedback(limit = 50): Promise<{ up: number; down: number; downRated: RatedAnswer[] }> {
  const db = getDb();
  const counts = await db
    .select({ feedback: chatMessages.feedback })
    .from(chatMessages)
    .where(isNotNull(chatMessages.feedback));
  const rows = await db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.feedback, "down"))
    .orderBy(desc(chatMessages.id))
    .limit(limit);
  const sessions = await messagesOfSessions([...new Set(rows.map((r) => r.sessionId))]);
  return {
    up: counts.filter((c) => c.feedback === "up").length,
    down: counts.filter((c) => c.feedback === "down").length,
    downRated: rows.map((r) => {
      const messages = sessions.get(r.sessionId) ?? [];
      return {
        id: r.id,
        sessionId: r.sessionId,
        createdAt: r.createdAt,
        answer: r.content,
        sources: r.sources ?? [],
        question: questionBefore(messages, r.id) ?? "",
        history: historyBefore(messages, r.id),
      };
    }),
  };
}

export interface HandoverQuestion {
  answerId: number;
  sessionId: string;
  createdAt: Date;
  question: string;
  reason: "keine_antwort" | "pruefung" | null;
}

/** Fragen, auf die im FAQ-Modus eine Übergabe folgte, neueste zuerst. */
export async function loadHandoverQuestions(limit = MAX_GAP_QUESTIONS): Promise<HandoverQuestion[]> {
  const rows = await getDb()
    .select()
    .from(chatMessages)
    .where(and(eq(chatMessages.replyType, "handover"), eq(chatMessages.mode, "faq")))
    .orderBy(desc(chatMessages.id))
    .limit(limit);
  const sessions = await messagesOfSessions([...new Set(rows.map((r) => r.sessionId))]);
  return rows.flatMap((r) => {
    const question = questionBefore(sessions.get(r.sessionId) ?? [], r.id);
    return question
      ? [{ answerId: r.id, sessionId: r.sessionId, createdAt: r.createdAt, question, reason: r.handoverReason }]
      : [];
  });
}
