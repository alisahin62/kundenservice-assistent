import { describe, expect, it } from "vitest";
import { historyBefore, questionBefore, toEvalCaseDraft } from "./conversation";

const msgs = [
  { id: 1, role: "user" as const, content: "Wann habt ihr montags offen?" },
  { id: 2, role: "assistant" as const, content: "8 bis 12 Uhr." },
  { id: 3, role: "user" as const, content: "Und freitags?" },
  { id: 4, role: "assistant" as const, content: "Freitags 8 bis 18 Uhr." },
  { id: 5, role: "user" as const, content: "Danke" },
];

describe("questionBefore", () => {
  it("findet die Frage direkt vor der Antwort", () => {
    expect(questionBefore(msgs, 4)).toBe("Und freitags?");
    expect(questionBefore(msgs, 2)).toBe("Wann habt ihr montags offen?");
    expect(questionBefore(msgs, 1)).toBeUndefined();
  });
});

describe("historyBefore", () => {
  it("nimmt den Verlauf bis zur Frage, ohne die Antwort selbst", () => {
    expect(historyBefore(msgs, 4)).toEqual(["Wann habt ihr montags offen?", "8 bis 12 Uhr.", "Und freitags?"]);
  });
});

describe("toEvalCaseDraft", () => {
  it("baut einen Fall, den ein Mensch noch vervollständigen muss", () => {
    const draft = JSON.parse(toEvalCaseDraft(historyBefore(msgs, 4), 4));
    expect(draft).toMatchObject({ id: "feedback-4", set: "dev", history: ["Wann habt ihr montags offen?", "8 bis 12 Uhr.", "Und freitags?"] });
    expect(draft.facts).toContain("BITTE EINTRAGEN");
  });

  it("schneidet den Verlauf so, dass er mit dem Patienten beginnt", () => {
    expect(JSON.parse(toEvalCaseDraft(["Antwort", "Frage"], 9)).history).toEqual(["Frage"]);
  });
});
