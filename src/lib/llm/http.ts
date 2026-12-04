// Gemeinsame Helfer für die LLM-Anbieter.
import { SafeError } from "@/lib/log";

export type ProviderName = "ollama" | "mistral";

export function getProviderName(): ProviderName {
  const provider = process.env.LLM_PROVIDER ?? "ollama";
  if (provider !== "ollama" && provider !== "mistral") {
    throw new SafeError(`Unbekannter LLM_PROVIDER: ${provider} (erlaubt: ollama, mistral)`);
  }
  return provider;
}

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new SafeError(`${name} ist nicht gesetzt (siehe .env.example).`);
  return value;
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
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new SafeError(`Anfrage an ${new URL(url).host} fehlgeschlagen: HTTP ${res.status}`);
  return res.json();
}
