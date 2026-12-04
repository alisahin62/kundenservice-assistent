// Speichert eine bestätigte Terminanfrage (DECISIONS.md 031).
// Der Entwurf kommt vom Browser zurück und wird darum hier noch einmal vollständig geprüft.
import { getDb } from "@/db";
import { appointmentRequests } from "@/db/schema";
import { AppointmentDraftSchema } from "@/lib/appointment";
import { logError } from "@/lib/log";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = AppointmentDraftSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Die Angaben sind unvollständig." }, { status: 400 });

  const d = parsed.data;
  try {
    const [row] = await getDb()
      .insert(appointmentRequests)
      .values({
        name: d.name,
        contact: d.kontakt,
        patientStatus: d.patientenstatus,
        insurance: d.versicherung,
        reason: d.grund,
        preferredTime: d.wunschzeitraum,
      })
      .returning({ id: appointmentRequests.id });
    console.info(`appointment saved id=${row.id}`);
    return Response.json({ ok: true }, { status: 201 });
  } catch (err) {
    logError("appointment error", err);
    return Response.json(
      { error: "Speichern fehlgeschlagen. Bitte rufen Sie uns an: 040 66969 120." },
      { status: 500 },
    );
  }
}
