// Signiertes Login-Cookie für den einen Admin (DECISIONS.md 034). Ohne Next, damit es testbar ist.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { SafeError } from "@/lib/log";

export const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const MIN_SECRET_LENGTH = 32;

function sign(payload: string, secret: string): string {
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new SafeError(`SESSION_SECRET muss mindestens ${MIN_SECRET_LENGTH} Zeichen lang sein.`);
  }
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

/** Vergleicht in konstanter Zeit. Hashen macht beide Seiten gleich lang. */
function safeEqual(a: string, b: string): boolean {
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(a), hash(b));
}

/** Token = Ablaufzeit in ms + "." + Signatur. Mehr braucht es für einen einzigen Admin nicht. */
export function createToken(secret: string, now = Date.now()): string {
  const expires = String(now + SESSION_TTL_MS);
  return `${expires}.${sign(expires, secret)}`;
}

export function verifyToken(token: string | undefined, secret: string, now = Date.now()): boolean {
  if (!token) return false;
  const [expires, signature, ...rest] = token.split(".");
  if (!expires || !signature || rest.length > 0) return false;
  if (!safeEqual(signature, sign(expires, secret))) return false;
  return Number(expires) > now;
}

export function passwordMatches(input: string, expected: string): boolean {
  return expected.length > 0 && safeEqual(input, expected);
}
