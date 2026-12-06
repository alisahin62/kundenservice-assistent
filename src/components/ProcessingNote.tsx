// Zeigt, wo der Chat verarbeitet wird (DECISIONS.md 042). Liest LLM_PROVIDER zur Laufzeit,
// nicht beim Build: Das Docker-Image wird ohne .env gebaut.
import { connection } from "next/server";
import { getProviderName } from "@/lib/llm/http";

const NOTES = {
  ollama: "Der Chat-Assistent läuft lokal auf dem Server der Praxis. Ihre Eingaben verlassen ihn nicht.",
  mistral: "Der Chat-Assistent nutzt Mistral AI (Rechenzentren in der EU). Ihre Eingaben werden dorthin übertragen.",
  groq:
    "Öffentliche Demo: Der Chat-Assistent nutzt Groq und Cloudflare (Unternehmen aus den USA). Ihre Eingaben werden dorthin übertragen. Bitte geben Sie keine echten persönlichen oder gesundheitlichen Daten ein.",
} as const;

export async function ProcessingNote() {
  await connection();
  return <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600">{NOTES[getProviderName()]}</p>;
}
