// Speichert eine Chat-Runde für die Admin-Ansicht (DECISIONS.md 035). Phase 7 löscht nach 7 Tagen.
import { getDb } from "@/db";
import { chatMessages, chatSessions } from "@/db/schema";

export interface Exchange {
  sessionId: string;
  mode: "faq" | "appointment";
  userText: string;
  reply: { type: string; text: string; sources?: { section: string }[] };
}

export async function saveExchange({ sessionId, mode, userText, reply }: Exchange): Promise<void> {
  const db = getDb();
  await db.transaction(async (tx) => {
    await tx
      .insert(chatSessions)
      .values({ id: sessionId })
      .onConflictDoUpdate({ target: chatSessions.id, set: { lastMessageAt: new Date() } });
    await tx.insert(chatMessages).values([
      { sessionId, mode, role: "user", content: userText },
      {
        sessionId,
        mode,
        role: "assistant",
        content: reply.text,
        replyType: reply.type,
        sources: reply.sources?.map((s) => s.section) ?? null,
      },
    ]);
  });
}
