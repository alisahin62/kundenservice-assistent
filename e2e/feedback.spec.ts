// Rückmeldungen und Wissenslücken (DECISIONS.md 051).
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { HANDOVER_TEXT } from "@/lib/rag/answer";
import { E2E_DATABASE_URL } from "./env";
import { ask, loginAsAdmin, mockChat, openChat } from "./helpers";

test("👎 unter einer Antwort schickt die Bewertung mit Sitzung und Antwort-ID", async ({ page }) => {
  await mockChat(page, {
    type: "answer",
    text: "Ja, es gibt einen Aufzug.",
    sources: [{ source: "anfahrt.md", title: "Anfahrt", section: "Anfahrt > Barrierefreiheit" }],
    messageId: 42,
  });
  let sent: unknown;
  await page.route("**/api/feedback", async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { ok: true } });
  });

  const chat = await openChat(page);
  await ask(page, "Gibt es einen Aufzug?");
  await chat.getByRole("button", { name: "Antwort war nicht hilfreich" }).click();
  await expect(chat.getByText("Danke für Ihre Rückmeldung.")).toBeVisible();
  expect(sent).toMatchObject({ messageId: 42, rating: "down", sessionId: expect.stringMatching(/^[0-9a-f-]{36}$/) });
});

test("Keine Bewertung unter einer Übergabe", async ({ page }) => {
  await mockChat(page, { type: "handover", text: HANDOVER_TEXT });
  const chat = await openChat(page);
  await ask(page, "Gibt es WLAN?");
  await expect(chat.getByRole("link", { name: "Zum Kontaktformular" })).toBeVisible();
  await expect(chat.getByRole("button", { name: /hilfreich/ })).toHaveCount(0);
});

test("Bewertung und Übergabe erscheinen im Admin-Bereich", async ({ page }) => {
  // Ein gespeichertes Gespräch direkt in der Testdatenbank: Antwort und Übergabe, wie sie der Chat ablegt.
  const sessionId = randomUUID();
  const sql = postgres(E2E_DATABASE_URL, { max: 1 });
  await sql`insert into chat_sessions (id) values (${sessionId})`;
  await sql`insert into chat_messages (session_id, role, content, mode)
            values (${sessionId}, 'user', 'Wann haben Sie mittwochs geöffnet?', 'faq')`;
  const [answer] = await sql`insert into chat_messages (session_id, role, content, reply_type, mode)
            values (${sessionId}, 'assistant', 'Mittwochs 8 bis 18 Uhr.', 'answer', 'faq') returning id`;
  await sql`insert into chat_messages (session_id, role, content, mode) values (${sessionId}, 'user', 'Haben Sie WLAN im Wartezimmer?', 'faq')`;
  await sql`insert into chat_messages (session_id, role, content, reply_type, handover_reason, mode)
            values (${sessionId}, 'assistant', ${HANDOVER_TEXT}, 'handover', 'keine_antwort', 'faq')`;
  await sql.end();

  // Fremde Sitzung darf nicht bewerten, die eigene schon.
  const other = await page.request.post("/api/feedback", { data: { sessionId: randomUUID(), messageId: answer.id, rating: "down" } });
  expect(other.status()).toBe(404);
  const own = await page.request.post("/api/feedback", { data: { sessionId, messageId: answer.id, rating: "down" } });
  expect(own.status()).toBe(200);

  await loginAsAdmin(page);
  await page.getByRole("link", { name: "Rückmeldungen" }).click();
  await expect(page.getByText("Wann haben Sie mittwochs geöffnet?")).toBeVisible();
  await expect(page.getByText("Mittwochs 8 bis 18 Uhr.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Als Testfrage kopieren" })).toBeVisible();

  // Ohne erreichbares Embedding-Modell zeigt die Seite die Fragen ungruppiert.
  await page.getByRole("link", { name: "Wissenslücken" }).click();
  await expect(page.getByText("Gruppieren ist gerade nicht möglich")).toBeVisible();
  await expect(page.getByText("Haben Sie WLAN im Wartezimmer?")).toBeVisible();
});
