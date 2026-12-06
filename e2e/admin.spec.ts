import { expect, test } from "@playwright/test";
import { expectAdminHome, loginAsAdmin } from "./helpers";

test("Admin-Seiten leiten ohne Anmeldung zum Login um", async ({ page }) => {
  for (const path of ["/admin", "/admin/chats", "/admin/dokumente", "/admin/rueckmeldungen", "/admin/wissensluecken"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin\/login$/);
  }
});

test("Falsches Passwort wird abgelehnt", async ({ page }) => {
  await loginAsAdmin(page, "falsches-passwort");
  // Die Meldung hängt per aria-describedby am Feld, so lesen Screenreader sie mit vor.
  await expect(page.getByLabel("Passwort")).toHaveAccessibleDescription("Das Passwort ist falsch.");
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test("Anmelden, Bereiche öffnen, Abmelden", async ({ page }) => {
  await loginAsAdmin(page);
  await expectAdminHome(page);

  await page.getByRole("link", { name: "Chats" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Chats/);
  await page.getByRole("link", { name: "Dokumente" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Dokumente/);

  await page.getByRole("button", { name: "Abmelden" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
});
