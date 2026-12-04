import { getDb } from "@/db";
import { contactRequests } from "@/db/schema";
import { ContactRequestSchema } from "@/lib/contact";
import { logError } from "@/lib/log";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = ContactRequestSchema.safeParse(body);
  if (!parsed.success) {
    // Feldbezogene Fehlermeldungen für das Formular, ohne die Eingaben zurückzugeben.
    const errors = Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]));
    return Response.json({ errors }, { status: 400 });
  }

  try {
    const [row] = await getDb().insert(contactRequests).values(parsed.data).returning({ id: contactRequests.id });
    console.info(`contact saved id=${row.id}`);
    return Response.json({ ok: true }, { status: 201 });
  } catch (err) {
    logError("contact error", err);
    return Response.json({ errors: { form: "Speichern fehlgeschlagen. Bitte rufen Sie uns an." } }, { status: 500 });
  }
}
