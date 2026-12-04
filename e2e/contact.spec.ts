import { expect, test } from "@playwright/test";
import { loginAsAdmin } from "./helpers";

test("Kontaktformular: Fehler bei leeren Feldern, danach Versand und Anzeige im Admin-Bereich", async ({ page }) => {
  await page.goto("/kontakt");
  await page.getByRole("button", { name: "Anfrage senden" }).click();
  await expect(page.getByText("Bitte geben Sie Ihren Namen an.")).toBeVisible();
  await expect(page.getByText("Bitte geben Sie eine Telefonnummer oder E-Mail-Adresse an.")).toBeVisible();

  await page.getByLabel("Name").fill("Klaus Kontakttest");
  await page.getByLabel("Telefon oder E-Mail").fill("040 1234567");
  await page.getByLabel(/Ihr Anliegen/).fill("Bitte um Rückruf wegen einer Bescheinigung.");
  await page.getByRole("button", { name: "Anfrage senden" }).click();
  await expect(page.getByRole("status")).toContainText("Ihre Anfrage ist bei uns angekommen");

  await loginAsAdmin(page);
  const row = page.getByRole("row", { name: /Klaus Kontakttest/ });
  await expect(row).toContainText("040 1234567");
  await expect(row).toContainText("Bitte um Rückruf wegen einer Bescheinigung.");
});
