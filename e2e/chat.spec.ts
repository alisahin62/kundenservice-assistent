import { expect, test } from "@playwright/test";
import { EMERGENCY_TEXT, HANDOVER_TEXT } from "@/lib/rag/answer";
import { ask, mockChat, openChat } from "./helpers";

test("Notfall: feste Antwort vom echten Server, ganz ohne LLM", async ({ page }) => {
  const chat = await openChat(page);
  await ask(page, "Ich habe starke Brustschmerzen");
  await expect(chat.getByRole("alert")).toHaveText(EMERGENCY_TEXT);
});

test("Ohne erreichbares LLM zeigt das Widget einen Hinweis mit Telefonnummer", async ({ page }) => {
  const chat = await openChat(page);
  await ask(page, "Wann haben Sie geöffnet?");
  await expect(chat.getByText("Der Assistent ist gerade nicht erreichbar")).toBeVisible();
  await expect(chat.getByText("040 66969 120")).toBeVisible();
});

test("Antwort mit Quellen", async ({ page }) => {
  await mockChat(page, {
    type: "answer",
    text: "Montags haben wir von 8 bis 12 Uhr geöffnet.",
    sources: [{ source: "sprechzeiten.md", title: "Sprechzeiten", section: "Sprechzeiten > Montag" }],
  });
  const chat = await openChat(page);
  await ask(page, "Wann haben Sie montags geöffnet?");
  await expect(chat.getByText("Montags haben wir von 8 bis 12 Uhr geöffnet.")).toBeVisible();
  await expect(chat.getByText("Quellen:")).toBeVisible();
  await expect(chat.getByText("Sprechzeiten > Montag")).toBeVisible();
});

test("Übergabe: Link führt zum Kontaktformular", async ({ page }) => {
  await mockChat(page, { type: "handover", text: HANDOVER_TEXT });
  const chat = await openChat(page);
  await ask(page, "Haben Sie einen Parkplatz für Wohnmobile?");
  await chat.getByRole("link", { name: "Zum Kontaktformular" }).click();
  await expect(page).toHaveURL(/\/kontakt$/);
  await expect(page.getByRole("heading", { name: "Kontakt", level: 1 })).toBeVisible();
});
