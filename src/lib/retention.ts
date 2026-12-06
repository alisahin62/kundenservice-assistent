// Löschen nach Ablauf der Aufbewahrungsfrist (DECISIONS.md 039, 040).
import { lt } from "drizzle-orm";
import { getDb } from "@/db";
import { appointmentRequests, chatSessions, contactRequests, rateLimits } from "@/db/schema";
import { logError, SafeError } from "@/lib/log";

export const DEFAULT_RETENTION_DAYS = 7;
const MAX_RETENTION_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;
const INTERVAL_MS = 60 * 60 * 1000;

/** Frist aus RETENTION_DAYS. Ein falscher Wert bricht ab, statt still eine andere Frist zu nutzen. */
export function retentionDays(raw = process.env.RETENTION_DAYS): number {
  if (raw === undefined || raw.trim() === "") return DEFAULT_RETENTION_DAYS;
  const days = Number(raw);
  if (!Number.isInteger(days) || days < 1 || days > MAX_RETENTION_DAYS) {
    throw new SafeError(`RETENTION_DAYS muss eine ganze Zahl von 1 bis ${MAX_RETENTION_DAYS} sein.`);
  }
  return days;
}

export function cutoffDate(days: number, now = new Date()): Date {
  return new Date(now.getTime() - days * DAY_MS);
}

export interface DeletedCounts {
  chats: number;
  contacts: number;
  appointments: number;
  rateLimits: number;
}

/** Löscht alles, was älter als die Frist ist. Chat-Nachrichten verschwinden mit ihrem Chat. */
export async function deleteExpired(now = new Date()): Promise<DeletedCounts> {
  const cutoff = cutoffDate(retentionDays(), now);
  const db = getDb();
  return db.transaction(async (tx) => {
    const chats = await tx
      .delete(chatSessions)
      .where(lt(chatSessions.lastMessageAt, cutoff))
      .returning({ id: chatSessions.id });
    const contacts = await tx
      .delete(contactRequests)
      .where(lt(contactRequests.createdAt, cutoff))
      .returning({ id: contactRequests.id });
    const appointments = await tx
      .delete(appointmentRequests)
      .where(lt(appointmentRequests.createdAt, cutoff))
      .returning({ id: appointmentRequests.id });
    // Zähler der Grenze pro IP braucht es nach einer Stunde nicht mehr; ein Tag ist großzügig (052).
    const limits = await tx
      .delete(rateLimits)
      .where(lt(rateLimits.windowStart, cutoffDate(1, now)))
      .returning({ key: rateLimits.key });
    return {
      chats: chats.length,
      contacts: contacts.length,
      appointments: appointments.length,
      rateLimits: limits.length,
    };
  });
}

/** Einmal sofort, dann stündlich. Läuft im Server-Prozess (src/instrumentation.ts). */
export function startRetentionSchedule(): void {
  const g = globalThis as { retentionTimer?: ReturnType<typeof setInterval> };
  if (g.retentionTimer) return; // Der Dev-Server lädt Module neu: nur einen Timer starten.

  const run = async () => {
    try {
      const deleted = await deleteExpired();
      console.info(
        `retention days=${retentionDays()} deleted chats=${deleted.chats} contacts=${deleted.contacts} appointments=${deleted.appointments} rate_limits=${deleted.rateLimits}`,
      );
    } catch (err) {
      logError("retention error", err);
    }
  };
  void run();
  g.retentionTimer = setInterval(run, INTERVAL_MS);
  g.retentionTimer.unref(); // Hält den Prozess beim Beenden nicht auf.
}
