import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

// Die Grenze liegt im E2E-Server bei 3 Fragen pro Stunde (playwright.config.ts).
// Eine eigene Adresse pro Lauf, damit frühere Läufe in derselben Stunde nicht mitzählen.
test("Nach zu vielen Fragen kommt 429 mit Hinweis und Retry-After", async ({ request }) => {
  const headers = { "x-forwarded-for": `198.51.100.${Math.floor(Math.random() * 250)}-${randomUUID()}` };
  const data = { messages: [{ role: "user", content: "Wann haben Sie mittwochs geöffnet?" }] };

  // Das LLM ist im E2E-Server absichtlich unerreichbar: Die ersten drei Fragen zählen, enden aber mit 503.
  for (let i = 0; i < 3; i++) {
    const res = await request.post("/api/chat", { data, headers });
    expect(res.status()).toBe(503);
  }

  const limited = await request.post("/api/chat", { data, headers });
  expect(limited.status()).toBe(429);
  expect(Number(limited.headers()["retry-after"])).toBeGreaterThan(0);
  expect((await limited.json()).error).toContain("sehr viele Fragen");

  // Eine andere Adresse ist davon nicht betroffen.
  const other = await request.post("/api/chat", { data, headers: { "x-forwarded-for": randomUUID() } });
  expect(other.status()).toBe(503);

  // Kaputte Anfragen zählen nicht und bleiben 400.
  const invalid = await request.post("/api/chat", { data: { messages: [] }, headers });
  expect(invalid.status()).toBe(400);
});
