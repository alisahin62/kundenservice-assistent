// E2E-Tests (DECISIONS.md 044): echter Produktions-Server und echte Datenbank, nur /api/chat wird
// in einzelnen Tests im Browser durch feste Antworten ersetzt. Ollama wird nie gebraucht.
import { defineConfig, devices } from "@playwright/test";
import { ADMIN_PASSWORD, E2E_DATABASE_URL } from "./e2e/env";

const PORT = 3210;

export default defineConfig({
  testDir: "./e2e",
  // Die Tests teilen sich eine Datenbank; nacheinander bleiben sie leicht zu verstehen.
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Wie im Docker-Image: der Standalone-Server. In der CI baut ein eigener Schritt vorher.
    command: [
      "npx tsx e2e/setup-db.ts",
      process.env.CI ? null : "npm run build",
      "cp -R public .next/standalone/ && cp -R .next/static .next/standalone/.next/",
      "node .next/standalone/server.js",
    ]
      .filter(Boolean)
      .join(" && "),
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 180_000,
    // Werte aus der Umgebung haben Vorrang vor .env, die Next.js sonst selbst lädt.
    env: {
      DATABASE_URL: E2E_DATABASE_URL,
      LLM_PROVIDER: "ollama",
      // Absichtlich unerreichbar: Ein Test, der das LLM bräuchte, schlägt sichtbar fehl.
      OLLAMA_BASE_URL: "http://127.0.0.1:9",
      // Testwerte nur für diesen lokalen Server, keine echten Zugangsdaten.
      ADMIN_PASSWORD,
      SESSION_SECRET: "e2e-session-secret-nur-fuer-tests-0123456789",
      RETENTION_DAYS: "7",
      // Kleine Grenze, damit e2e/rate-limit.spec.ts sie schnell erreicht. Andere Tests nutzen eine Attrappe für /api/chat.
      RATE_LIMIT_SECRET: "e2e-rate-limit-secret-nur-fuer-tests",
      RATE_LIMIT_PER_HOUR: "3",
      PORT: String(PORT),
      HOSTNAME: "localhost",
    },
  },
});
