// 👍/👎 zu einer Antwort im Chat (DECISIONS.md 051). Nur die Bewertung, kein Freitext: Patienten
// würden dort Beschwerden eintippen. Gespeichert an der Antwort selbst, gelöscht mit dem Chat.
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { chatMessages } from "@/db/schema";

export const FeedbackSchema = z.object({
  sessionId: z.uuid(),
  messageId: z.number().int().positive(),
  rating: z.enum(["up", "down"]),
});
export type Feedback = z.infer<typeof FeedbackSchema>;

/**
 * Speichert nur, wenn die Antwort zu dieser Sitzung gehört und eine echte Antwort ist.
 * Die Sitzungs-ID kennt nur der Browser des Patienten: So kann niemand fremde Antworten bewerten.
 */
export async function saveFeedback({ sessionId, messageId, rating }: Feedback): Promise<boolean> {
  const updated = await getDb()
    .update(chatMessages)
    .set({ feedback: rating })
    .where(
      and(
        eq(chatMessages.id, messageId),
        eq(chatMessages.sessionId, sessionId),
        eq(chatMessages.role, "assistant"),
        eq(chatMessages.replyType, "answer"),
      ),
    )
    .returning({ id: chatMessages.id });
  return updated.length === 1;
}
