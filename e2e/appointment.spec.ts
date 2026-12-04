import { expect, test } from "@playwright/test";
import { DRAFT_TEXT } from "@/lib/appointmentTurn";
import { ask, loginAsAdmin, mockChat, openChat } from "./helpers";

test("Terminanfrage: Entwurf bestätigen, danach steht sie im Admin-Bereich", async ({ page }) => {
  // Nur das Ausfüllen durch das LLM ist ersetzt. Speichern und Admin-Seite laufen echt.
  await mockChat(page, {
    type: "appointment_draft",
    text: DRAFT_TEXT,
    draft: {
      name: "Erika Termintest",
      kontakt: "erika.termin@example.org",
      patientenstatus: "neu",
      versicherung: "gesetzlich",
      grund: "Vorsorge",
      wunschzeitraum: "nächste Woche vormittags",
    },
  });
  const chat = await openChat(page);
  await chat.getByRole("button", { name: "Termin anfragen" }).click();
  await ask(page, "Erika Termintest, erika.termin@example.org, neu, gesetzlich, Vorsorge, nächste Woche vormittags");

  await expect(chat.getByText(DRAFT_TEXT)).toBeVisible();
  await expect(chat.getByText("Neupatient")).toBeVisible();
  await chat.getByRole("button", { name: "Bestätigen" }).click();
  await expect(chat.getByText("Ihre Terminanfrage ist bei uns eingegangen")).toBeVisible();
  // Der Entwurf ist danach nicht mehr bestätigbar.
  await expect(chat.getByRole("button", { name: "Bestätigen" })).toHaveCount(0);

  await loginAsAdmin(page);
  const row = page.getByRole("row", { name: /Erika Termintest/ });
  await expect(row).toContainText("erika.termin@example.org");
  await expect(row).toContainText("Neupatient");
  await expect(row).toContainText("nächste Woche vormittags");
});

test("Terminanfrage abbrechen", async ({ page }) => {
  const chat = await openChat(page);
  await chat.getByRole("button", { name: "Termin anfragen" }).click();
  await chat.getByRole("button", { name: "Terminanfrage abbrechen" }).click();
  await expect(chat.getByText("Die Terminanfrage wurde abgebrochen.")).toBeVisible();
  await expect(chat.getByRole("button", { name: "Termin anfragen" })).toBeVisible();
});
