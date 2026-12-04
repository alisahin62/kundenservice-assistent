import { describe, expect, it } from "vitest";
import { ContactRequestSchema } from "./contact";

const valid = { name: "Erika Muster", contact: "040 123456", message: "Bitte rufen Sie mich zurück." };

describe("ContactRequestSchema", () => {
  it.each(["040 123456", "+49 (40) 123-456", "erika@example.org"])("akzeptiert Kontakt %s", (contact) => {
    expect(ContactRequestSchema.safeParse({ ...valid, contact }).success).toBe(true);
  });

  it.each(["", "12345", "erika@", "ruf mich an"])("lehnt Kontakt %j ab", (contact) => {
    expect(ContactRequestSchema.safeParse({ ...valid, contact }).success).toBe(false);
  });

  it("lehnt zu lange Nachrichten ab", () => {
    expect(ContactRequestSchema.safeParse({ ...valid, message: "x".repeat(501) }).success).toBe(false);
  });

  it("entfernt Leerzeichen am Rand", () => {
    expect(ContactRequestSchema.parse({ ...valid, name: "  Erika  " }).name).toBe("Erika");
  });
});
