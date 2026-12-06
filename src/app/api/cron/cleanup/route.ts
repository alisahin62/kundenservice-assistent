// Löschen nach Ablauf der Frist auf Vercel (DECISIONS.md 050): Dort gibt es keinen dauerhaften Server
// für den stündlichen Timer, stattdessen ruft Vercel diese Route einmal am Tag auf (vercel.json).
import { connection } from "next/server";
import { isCronAuthorized } from "@/lib/cronAuth";
import { logError } from "@/lib/log";
import { deleteExpired, retentionDays } from "@/lib/retention";

export async function GET(request: Request) {
  await connection();
  if (!isCronAuthorized(request.headers.get("authorization"))) {
    return Response.json({ error: "Nicht erlaubt." }, { status: 401 });
  }
  try {
    const deleted = await deleteExpired();
    console.info(
      `retention days=${retentionDays()} deleted chats=${deleted.chats} contacts=${deleted.contacts} appointments=${deleted.appointments} rate_limits=${deleted.rateLimits}`,
    );
    return Response.json({ status: "ok", ...deleted });
  } catch (err) {
    logError("retention error", err);
    return Response.json({ error: "Löschen fehlgeschlagen." }, { status: 500 });
  }
}
