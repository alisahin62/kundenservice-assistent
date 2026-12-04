import { describe, expect, it } from "vitest";
import { START_TEXT, QUESTIONS } from "@/lib/appointment";
import { fieldMatches, scoreToolCase, toAppointmentHistory } from "./tool";

describe("toAppointmentHistory", () => {
  it("beginnt mit dem Starttext und löst Verweise auf feste Texte auf", () => {
    const history = toAppointmentHistory(["Max Meier", "@frage:kontakt", "040 123456"]);
    expect(history).toEqual([
      { role: "assistant", content: START_TEXT },
      { role: "user", content: "Max Meier" },
      { role: "assistant", content: QUESTIONS.kontakt },
      { role: "user", content: "040 123456" },
    ]);
  });
});

describe("fieldMatches", () => {
  it("vergleicht Telefonnummern nur nach Ziffern", () => {
    expect(fieldMatches("kontakt", "040/123 456", "040 123456")).toBe(true);
    expect(fieldMatches("kontakt", "040 123457", "040 123456")).toBe(false);
  });

  it("akzeptiert Freitext, der den erwarteten Text enthält", () => {
    expect(fieldMatches("wunschzeitraum", "Freitag vormittag", "Freitag")).toBe(true);
    expect(fieldMatches("wunschzeitraum", "Montag", "Freitag")).toBe(false);
  });
});

describe("scoreToolCase", () => {
  it("unterscheidet korrekt, falsch, fehlt, erfunden und übernommene Beschwerden", () => {
    const score = scoreToolCase(
      {
        id: "x",
        beschreibung: "",
        turns: ["…"],
        expected: { name: "Max Meier", grund: "Akut", kontakt: "040 123456" },
        forbidden: ["rücken"],
      },
      { name: "Max Meier", grund: "Vorsorge", versicherung: "privat", wunschzeitraum: "wegen Rücken" },
    );
    expect(score).toEqual({
      korrekt: ["name"],
      falsch: ["grund"],
      fehlt: ["kontakt"],
      erfunden: ["versicherung", "wunschzeitraum"],
      uebernommen: ["rücken"],
    });
  });
});
