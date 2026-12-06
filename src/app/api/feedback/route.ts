import { FeedbackSchema, saveFeedback } from "@/lib/feedback";
import { logError } from "@/lib/log";

export async function POST(request: Request) {
  const parsed = FeedbackSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Ungültige Anfrage." }, { status: 400 });
  try {
    const saved = await saveFeedback(parsed.data);
    // Nur Metadaten loggen (Phase 7).
    console.info(`feedback rating=${parsed.data.rating} saved=${saved}`);
    return saved ? Response.json({ ok: true }) : Response.json({ error: "Antwort nicht gefunden." }, { status: 404 });
  } catch (err) {
    logError("feedback error", err);
    return Response.json({ error: "Speichern fehlgeschlagen." }, { status: 500 });
  }
}
