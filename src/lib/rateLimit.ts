// Grenze pro IP-Adresse für /api/chat (DECISIONS.md 052): schützt das Gratis-Kontingent der Live-Demo.
import { createHmac } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { rateLimits } from "@/db/schema";
import { logError, SafeError } from "@/lib/log";

export const DEFAULT_RATE_LIMIT_PER_HOUR = 20;
const MAX_RATE_LIMIT_PER_HOUR = 10_000;
const HOUR_MS = 60 * 60 * 1000;

/** Fragen pro Stunde aus RATE_LIMIT_PER_HOUR. 0 schaltet die Grenze aus. */
export function rateLimitPerHour(raw = process.env.RATE_LIMIT_PER_HOUR): number {
  if (raw === undefined || raw.trim() === "") return DEFAULT_RATE_LIMIT_PER_HOUR;
  const limit = Number(raw);
  if (!Number.isInteger(limit) || limit < 0 || limit > MAX_RATE_LIMIT_PER_HOUR) {
    throw new SafeError(`RATE_LIMIT_PER_HOUR muss eine ganze Zahl von 0 bis ${MAX_RATE_LIMIT_PER_HOUR} sein.`);
  }
  return limit;
}

/** Auf Vercel setzt die Plattform x-forwarded-for selbst; der erste Eintrag ist der Client. */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unbekannt";
}

/**
 * Gespeichert wird nur ein HMAC der IP. Ein einfacher Hash ohne Schlüssel ließe sich
 * bei rund 4 Milliarden IPv4-Adressen in kurzer Zeit zurückrechnen.
 */
export function ipKey(ip: string, secret: string): string {
  return createHmac("sha256", secret).update(ip).digest("hex");
}

/** Feste Stundenfenster: einfacher als ein gleitendes Fenster und für eine Demo genau genug. */
export function windowStart(now: Date): Date {
  return new Date(Math.floor(now.getTime() / HOUR_MS) * HOUR_MS);
}

export function secondsUntilNextWindow(now: Date): number {
  return Math.ceil((windowStart(now).getTime() + HOUR_MS - now.getTime()) / 1000);
}

export function rateLimitText(retryAfterSeconds: number): string {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  return (
    "Sie haben in kurzer Zeit sehr viele Fragen gestellt. " +
    `Bitte versuchen Sie es in etwa ${minutes} ${minutes === 1 ? "Minute" : "Minuten"} erneut ` +
    "oder rufen Sie uns an: 040 66969 120."
  );
}

export type RateLimitResult = { allowed: true } | { allowed: false; retryAfterSeconds: number };

/** Zählt atomar hoch: Auch gleichzeitige Anfragen bekommen jede ihren eigenen Stand. */
async function countRequest(key: string, start: Date): Promise<number> {
  const [row] = await getDb()
    .insert(rateLimits)
    .values({ key, windowStart: start })
    .onConflictDoUpdate({
      target: [rateLimits.key, rateLimits.windowStart],
      set: { count: sql`${rateLimits.count} + 1` },
    })
    .returning({ count: rateLimits.count });
  return row.count;
}

let warnedMissingSecret = false;

/**
 * Ohne RATE_LIMIT_SECRET ist die Grenze aus (mit Warnung im Log). Fehler beim Zählen lassen
 * die Anfrage durch: Ohne Datenbank scheitert die Suche ohnehin, eine zweite Fehlerquelle braucht es nicht.
 */
export async function checkRateLimit(
  headers: Headers,
  now = new Date(),
  secret = process.env.RATE_LIMIT_SECRET,
): Promise<RateLimitResult> {
  try {
    const limit = rateLimitPerHour();
    if (limit === 0) return { allowed: true };
    if (!secret) {
      if (!warnedMissingSecret) console.warn("rate limit off: RATE_LIMIT_SECRET fehlt");
      warnedMissingSecret = true;
      return { allowed: true };
    }
    const count = await countRequest(ipKey(clientIp(headers), secret), windowStart(now));
    if (count <= limit) return { allowed: true };
    return { allowed: false, retryAfterSeconds: secondsUntilNextWindow(now) };
  } catch (err) {
    logError("rate limit error", err);
    return { allowed: true };
  }
}
