import { expect, type Page } from "@playwright/test";
import type { AppointmentReply } from "@/lib/appointmentTurn";
import type { ChatReply } from "@/lib/rag/answer";
import { ADMIN_PASSWORD } from "./env";

/** Ersetzt die Antwort von /api/chat im Browser. Die Typen halten die Attrappe nah an der echten API. */
export async function mockChat(
  page: Page,
  reply: (ChatReply & { offerAppointment?: boolean; messageId?: number }) | AppointmentReply,
) {
  await page.route("**/api/chat", (route) => route.fulfill({ json: reply }));
}

export async function openChat(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Fragen? Zum Chat-Assistenten" }).click();
  return page.getByRole("region", { name: "Chat-Assistent" });
}

export async function ask(page: Page, text: string) {
  await page.getByLabel(/Ihre Frage|Ihre Angaben/).fill(text);
  await page.getByRole("button", { name: "Senden" }).click();
}

export async function loginAsAdmin(page: Page, password = ADMIN_PASSWORD) {
  await page.goto("/admin/login");
  await page.getByLabel("Passwort").fill(password);
  await page.getByRole("button", { name: "Anmelden" }).click();
}

export async function expectAdminHome(page: Page) {
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: "Anfragen", level: 1 })).toBeVisible();
}
