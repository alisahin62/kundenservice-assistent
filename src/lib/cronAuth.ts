// Schutz für die Cron-Route auf Vercel (DECISIONS.md 050).
import { timingSafeEqual } from "node:crypto";

/** Vercel schickt CRON_SECRET als Bearer-Token mit. Ohne gesetztes Secret ist die Route gesperrt. */
export function isCronAuthorized(header: string | null, secret = process.env.CRON_SECRET): boolean {
  if (!secret || !header) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
