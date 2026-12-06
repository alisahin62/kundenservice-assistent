import { describe, expect, it, vi } from "vitest";
import { appointmentTurn } from "@/lib/appointmentTurn";
import type { ChatProvider } from "@/lib/llm/chat";
import type { EmbeddingProvider } from "@/lib/llm/embeddings";
import { answer, EMERGENCY_TEXT } from "./answer";
import { buildEmergencyMessages, detectEmergencyLlm, EMERGENCY_SYSTEM_PROMPT } from "./emergencyLlm";

// Die Suche braucht eine Datenbank; hier findet sie nichts.
vi.mock("./retrieve", () => ({ retrieve: vi.fn(async () => []) }));
const embedder: EmbeddingProvider = { model: "test", embed: async () => [] };

const urteil = (notfall: boolean) => JSON.stringify({ begruendung: "…", akuter_notfall: notfall });
const handover = JSON.stringify({ antwort_steht_in_quellen: false, answer: "", sources: [] });

/** Fake-Modell, das nacheinander diese Ausgaben liefert. */
function fakeChat(...outputs: string[]): ChatProvider {
  const completeJson = vi.fn();
  for (const o of outputs) completeJson.mockResolvedValueOnce(o);
  return { model: "fake", completeJson };
}

const user = (content: string) => [{ role: "user" as const, content }];

describe("detectEmergencyLlm", () => {
  it.each([
    [urteil(true), true],
    [urteil(false), false],
    ["kein JSON", false],
    [JSON.stringify({ akuter_notfall: true }), false],
  ])("Ausgabe %s → Notfall: %s", async (output, emergency) => {
    expect((await detectEmergencyLlm("Nachricht", fakeChat(output))).emergency).toBe(emergency);
  });

  it("zählt einen Fehler des Modells als „kein Notfall“", async () => {
    const chat: ChatProvider = { model: "fake", completeJson: vi.fn().mockRejectedValue(new Error("weg")) };
    expect(await detectEmergencyLlm("Nachricht", chat)).toEqual({ emergency: false, verdict: null });
  });

  it("gibt dem Modell nur die Nachricht", () => {
    expect(buildEmergencyMessages("Mir ist der Arm taub")).toEqual([
      { role: "system", content: EMERGENCY_SYSTEM_PROMPT },
      { role: "user", content: "Nachricht: Mir ist der Arm taub" },
    ]);
  });
});

describe("answer mit Notfallstufe per LLM", () => {
  it("antwortet mit dem Notfalltext, wenn das LLM einen Notfall erkennt", async () => {
    const chat = fakeChat(urteil(true));
    const { reply } = await answer(user("Mein Vater kann den Arm nicht mehr bewegen"), { chat, embedder });
    expect(reply).toEqual({ type: "emergency", text: EMERGENCY_TEXT });
    expect(chat.completeJson).toHaveBeenCalledTimes(1);
  });

  it("antwortet normal, wenn das LLM keinen Notfall sieht", async () => {
    const chat = fakeChat(urteil(false), handover);
    const { reply } = await answer(user("Haben Sie einen Aufzug?"), { chat, embedder });
    expect(reply.type).toBe("handover");
    expect(chat.completeJson).toHaveBeenCalledTimes(2);
  });

  it("fragt das LLM nicht, wenn schon ein Muster anschlägt", async () => {
    const chat = fakeChat();
    const { reply } = await answer(user("Ich habe Brustschmerzen"), { chat, embedder });
    expect(reply.type).toBe("emergency");
    expect(chat.completeJson).not.toHaveBeenCalled();
  });

  it("lässt sich für den Vergleich in der Evaluation abschalten", async () => {
    const chat = fakeChat(handover);
    await answer(user("Haben Sie einen Aufzug?"), { chat, embedder, emergencyLlm: false });
    expect(chat.completeJson).toHaveBeenCalledTimes(1);
  });
});

describe("appointmentTurn mit Notfallstufe per LLM", () => {
  it("antwortet mit dem Notfalltext statt mit einer Rückfrage", async () => {
    // Erst der Entwurf, dann das Notfall-Urteil: in dieser Reihenfolge werden die Aufrufe gestartet.
    const chat = fakeChat("{}", urteil(true));
    const reply = await appointmentTurn(user("Mir wird gerade schwarz vor Augen und alles dreht sich"), chat);
    expect(reply).toEqual({ type: "emergency", text: EMERGENCY_TEXT });
  });
});
