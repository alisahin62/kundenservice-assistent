import { describe, expect, it } from "vitest";
import { detectEmergency } from "./emergency";

describe("detectEmergency", () => {
  it.each([
    "Ich habe starke Brustschmerzen",
    "Mein Vater hat Schmerzen in der Brust",
    "ATEMNOT seit einer Stunde",
    "ich bekomme keine Luft mehr",
    "Meine Mutter ist bewusstlos",
    "Verdacht auf Schlaganfall",
    "Ich will mich umbringen",
    "Ich will nicht mehr leben",
  ])("erkennt Notfall: %s", (text) => {
    expect(detectEmergency(text)).toBe(true);
  });

  it.each([
    "Herzlich willkommen, wann haben Sie offen?",
    "Was kostet ein Attest?",
    "Kann ich mein Rezept online bestellen?",
    "Brauche ich für den Check-up eine Überweisung?",
    // "keine Luft" darf nicht in einem anderen Wort stecken
    "Gibt es eine Kleinluftpumpe für mein Fahrrad?",
  ])("kein Fehlalarm: %s", (text) => {
    expect(detectEmergency(text)).toBe(false);
  });

  it("schlägt bei Fachbegriffen in harmlosen Fragen trotzdem an (bekannte Grenze, DECISIONS.md 003)", () => {
    expect(detectEmergency("Behandeln Sie Patienten mit Atemnot bei COPD?")).toBe(true);
  });
});
