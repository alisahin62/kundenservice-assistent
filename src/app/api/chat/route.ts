import { z } from "zod";
import { mentionsAppointment } from "@/lib/appointment";
import { appointmentTurn } from "@/lib/appointmentTurn";
import { saveExchange, type Exchange } from "@/lib/chatLog";
import { getChatProvider } from "@/lib/llm/chat";
import { getEmbeddingProvider } from "@/lib/llm/embeddings";
import { answer, MAX_HISTORY } from "@/lib/rag/answer";
import { logError } from "@/lib/log";
import { checkRateLimit, rateLimitText } from "@/lib/rateLimit";

const RequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(1000),
      }),
    )
    .min(1)
    .max(20),
  // appointment: Terminmodus, die Nachrichten sind dann nur die seit dem Start des Modus (DECISIONS.md 029).
  mode: z.enum(["faq", "appointment"]).default("faq"),
  // Zufällige Gesprächs-ID aus dem Widget. Ohne ID wird nichts gespeichert (DECISIONS.md 035).
  sessionId: z.uuid().optional(),
});

/** Speichern darf den Chat nie stören: Fehler nur loggen, ohne Inhalt. Gibt die ID der Antwort zurück. */
async function store(sessionId: string | undefined, exchange: Omit<Exchange, "sessionId">): Promise<number | undefined> {
  if (!sessionId) return undefined;
  try {
    return await saveExchange({ sessionId, ...exchange });
  } catch (err) {
    logError("chat store error", err);
    return undefined;
  }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success || parsed.data.messages.at(-1)?.role !== "user") {
    return Response.json({ error: "Ungültige Anfrage." }, { status: 400 });
  }

  // Erst nach der Prüfung zählen: Kaputte Anfragen kosten kein Kontingent (DECISIONS.md 052).
  const limit = await checkRateLimit(request.headers);
  if (!limit.allowed) {
    console.info("chat rate_limited");
    return Response.json(
      { error: rateLimitText(limit.retryAfterSeconds) },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const { messages, mode, sessionId } = parsed.data;
  const userText = messages.at(-1)!.content;
  const started = Date.now();
  try {
    if (mode === "appointment") {
      const reply = await appointmentTurn(messages, getChatProvider());
      // Nur Metadaten loggen, nie Nachrichtentext oder Entwurf (DSGVO, siehe Phase 7).
      console.info(`chat mode=appointment reply=${reply.type} ms=${Date.now() - started}`);
      await store(sessionId, { mode, userText, reply });
      return Response.json(reply);
    }

    const { reply, handoverReason } = await answer(messages.slice(-MAX_HISTORY), {
      chat: getChatProvider(),
      embedder: getEmbeddingProvider(),
    });
    console.info(`chat reply=${reply.type} ms=${Date.now() - started}`);
    // Bei Terminwunsch bietet das Widget den Button „Termin anfragen“ an.
    const offerAppointment = reply.type !== "emergency" && mentionsAppointment(userText);
    const messageId = await store(sessionId, { mode, userText, reply, handoverReason });
    // Die ID braucht das Widget nur für 👍/👎 unter echten Antworten.
    return Response.json({ ...reply, offerAppointment, ...(reply.type === "answer" && messageId ? { messageId } : {}) });
  } catch (err) {
    logError(`chat error ms=${Date.now() - started}`, err);
    return Response.json(
      { error: "Der Assistent ist gerade nicht erreichbar. Bitte rufen Sie uns an: 040 66969 120." },
      { status: 503 },
    );
  }
}
