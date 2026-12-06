// Gemeinsame Helfer für die LLM-Anbieter.
import { SafeError } from "@/lib/log";

// groq: Chat bei Groq, Embeddings bei Cloudflare Workers AI, für die Live-Demo (DECISIONS.md 050).
export type ProviderName = "ollama" | "mistral" | "groq";

export function getProviderName(): ProviderName {
  const provider = process.env.LLM_PROVIDER ?? "ollama";
  if (provider !== "ollama" && provider !== "mistral" && provider !== "groq") {
    throw new SafeError(`Unbekannter LLM_PROVIDER: ${provider} (erlaubt: ollama, mistral, groq)`);
  }
  return provider;
}

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new SafeError(`${name} ist nicht gesetzt (siehe .env.example).`);
  return value;
}

const MAX_RATE_LIMIT_RETRIES = 3;
const MAX_RATE_LIMIT_WAIT_MS = 20_000;

/** Wartezeit aus dem Retry-After-Header (Sekunden), höchstens 20 s. Ohne Header: 5 s. */
export function retryAfterMs(header: string | null): number {
  const seconds = Number(header);
  if (!header || !Number.isFinite(seconds) || seconds < 0) return 5_000;
  return Math.min(Math.ceil(seconds * 1000), MAX_RATE_LIMIT_WAIT_MS);
}

/**
 * POST mit JSON und Zeitlimit. Bei Fehlern enthält die Meldung nur Host und Statuscode,
 * nie den Request-Inhalt: der kann Nutzertext enthalten, der nicht in Logs gehört.
 */
export async function postJson(
  url: string,
  body: unknown,
  { headers = {}, timeoutMs = 60_000 }: { headers?: Record<string, string>; timeoutMs?: number } = {},
): Promise<unknown> {
  let res: Response;
  for (let attempt = 0; ; attempt++) {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    // Gratis-Kontingente (Groq: Tokens pro Minute) sind schnell erschöpft: kurz warten und erneut versuchen.
    const waitMs = res.status === 429 ? retryAfterMs(res.headers.get("retry-after")) : null;
    if (waitMs === null || attempt >= MAX_RATE_LIMIT_RETRIES) break;
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  if (!res.ok) throw new SafeError(`Anfrage an ${new URL(url).host} fehlgeschlagen: HTTP ${res.status}`);
  return res.json();
}
