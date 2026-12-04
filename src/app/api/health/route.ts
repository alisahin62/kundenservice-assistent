import { connection } from "next/server";
import { getSql } from "@/db";

// Prüft, ob die App läuft und die Datenbank mit pgvector erreichbar ist.
export async function GET() {
  // Nicht beim Build vorab ausführen, sondern erst bei einer echten Anfrage.
  await connection();
  try {
    const rows = await getSql()`SELECT extversion FROM pg_extension WHERE extname = 'vector'`;
    if (rows.length === 0) {
      return Response.json({ status: "error", reason: "pgvector fehlt" }, { status: 503 });
    }
    return Response.json({ status: "ok", pgvector: rows[0].extversion });
  } catch {
    // Keine Details nach außen: die Fehlermeldung könnte Verbindungsdaten enthalten.
    return Response.json({ status: "error", reason: "Datenbank nicht erreichbar" }, { status: 503 });
  }
}
