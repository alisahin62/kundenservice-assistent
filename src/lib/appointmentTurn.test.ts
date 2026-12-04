import { describe, expect, it, vi } from "vitest";
import { buildFollowUp, QUESTIONS } from "./appointment";
import { appointmentTurn } from "./appointmentTurn";
import type { ChatProvider } from "./llm/chat";
import { EMERGENCY_TEXT } from "./rag/answer";

const complete = {
  name: "Erika Muster",
  kontakt: "erika@example.org",
  patientenstatus: "neu",
  versicherung: "privat",
  grund: "Vorsorge",
  wunschzeitraum: "nächste Woche vormittags",
};

/** Fake-Modell, das immer diese Ausgabe liefert (als JSON-Text). */
function fakeChat(output: unknown): ChatProvider {
  return {
    model: "fake",
    completeJson: vi.fn().mockResolvedValue(typeof output === "string" ? output : JSON.stringify(output)),
  };
}

const user = (content: string) => [{ role: "user" as const, content }];
const allSaid = user("Erika Muster, erika@example.org, neu, privat, Vorsorge, nächste Woche vormittags");

describe("appointmentTurn", () => {
  it("zeigt den Entwurf, wenn alle Angaben gültig sind", async () => {
    const reply = await appointmentTurn(allSaid, fakeChat(complete));
    expect(reply).toMatchObject({ type: "appointment_draft", draft: complete });
  });

  it("fragt mit festem Text nach fehlenden Angaben", async () => {
    const args = { ...complete, wunschzeitraum: undefined };
    const reply = await appointmentTurn(allSaid, fakeChat(args));
    expect(reply).toEqual({ type: "appointment_question", text: QUESTIONS.wunschzeitraum });
  });

  it("verwirft Werte, die nur das LLM kennt, und „unbekannt“", async () => {
    const args = { ...complete, name: "Max Mustermann", versicherung: "unbekannt" };
    const reply = await appointmentTurn(allSaid, fakeChat(args));
    expect(reply).toEqual({ type: "appointment_question", text: buildFollowUp(["name", "versicherung"]) });
  });

  it("sucht Belege nur in Nachrichten des Patienten, nicht in denen der Praxis", async () => {
    const history = [
      { role: "assistant" as const, content: "Zum Beispiel Erika Muster" },
      { role: "user" as const, content: "erika@example.org, neu, privat, Vorsorge, nächste Woche vormittags" },
    ];
    const reply = await appointmentTurn(history, fakeChat(complete));
    expect(reply).toEqual({ type: "appointment_question", text: QUESTIONS.name });
  });

  it("behandelt kaputtes JSON wie einen leeren Entwurf", async () => {
    for (const output of ["kein JSON", "null"]) {
      const reply = await appointmentTurn(user("…"), fakeChat(output));
      expect(reply.type).toBe("appointment_question");
      expect(reply.text).toContain(QUESTIONS.name);
    }
  });

  it("antwortet bei einem Notfall fest, ohne das LLM zu fragen", async () => {
    const chat = fakeChat(null);
    const reply = await appointmentTurn(user("Ich habe starke Brustschmerzen"), chat);
    expect(reply).toEqual({ type: "emergency", text: EMERGENCY_TEXT });
    expect(chat.completeJson).not.toHaveBeenCalled();
  });

  it("gibt dem LLM das ganze Gespräch als eine Nachricht", async () => {
    const chat = fakeChat(null);
    const history = [
      { role: "user" as const, content: "Erika Muster" },
      { role: "assistant" as const, content: QUESTIONS.kontakt },
      { role: "user" as const, content: "040 123456" },
    ];
    await appointmentTurn(history, chat);
    const [messages] = vi.mocked(chat.completeJson).mock.calls[0];
    expect(messages.map((m) => m.role)).toEqual(["system", "user"]);
    expect(messages[1].content).toBe(
      `Bisheriges Gespräch:\nPatient: Erika Muster\nPraxis: ${QUESTIONS.kontakt}\nPatient: 040 123456`,
    );
  });
});
