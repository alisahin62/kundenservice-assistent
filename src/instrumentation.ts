// Läuft einmal beim Start des Servers (Next.js Instrumentation, DECISIONS.md 040, 042).
import { PHASE_PRODUCTION_BUILD } from "next/constants";

export async function register() {
  // Nur im Node-Server, nicht beim Build (dort gibt es keine Datenbank).
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) return;

  if (process.env.LLM_PROVIDER === "mistral") {
    console.warn(
      "LLM_PROVIDER=mistral: Chatinhalte gehen an Mistral AI. Nötig sind ein Auftragsverarbeitungsvertrag " +
        "(Art. 28 DSGVO) und ein angepasster Datenschutzhinweis (DECISIONS.md 042).",
    );
  }

  if (process.env.LLM_PROVIDER === "groq") {
    console.warn("LLM_PROVIDER=groq: Chatinhalte gehen an Groq und Cloudflare (USA). Nur für die öffentliche Demo (DECISIONS.md 050).");
  }

  // Auf Vercel läuft kein dauerhafter Server: Dort löscht ein täglicher Cron (/api/cron/cleanup).
  if (process.env.VERCEL) return;
  const { startRetentionSchedule } = await import("./lib/retention");
  startRetentionSchedule();
}
