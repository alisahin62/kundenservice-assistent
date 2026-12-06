import { describe, expect, it, vi } from "vitest";
import type { ChatProvider } from "@/lib/llm/chat";
import type { EmbeddingProvider } from "@/lib/llm/embeddings";
import { answer, HANDOVER_TEXT } from "./answer";
import type { RetrievedChunk } from "./retrieve";
import { buildVerifyMessages, verifyAnswer, VERIFY_SYSTEM_PROMPT } from "./verify";

const chunk = (n: number): RetrievedChunk => ({
  chunkId: n,
  source: `doc${n}.md`,
  title: `Dokument ${n}`,
  content: `Dokument ${n} > Abschnitt ${n}\n\nInhalt ${n}`,
  similarity: 0.5,
});

// Die Suche braucht eine Datenbank; hier liefert sie immer dieselben drei Abschnitte.
vi.mock("./retrieve", () => ({ retrieve: vi.fn(async () => [chunk(1), chunk(2), chunk(3)]) }));
const embedder: EmbeddingProvider = { model: "test", embed: async () => [] };

const verdict = (frage: boolean, belegt: boolean) =>
  JSON.stringify({ begruendung: "…", beantwortet_genau_die_frage: frage, alle_aussagen_belegt: belegt });
const llmAnswer = JSON.stringify({ antwort_steht_in_quellen: true, answer: "Antwort aus Quelle 2.", sources: [2] });

/** Fake-Modell, das nacheinander diese Ausgaben liefert. */
function fakeChat(...outputs: string[]): ChatProvider {
  const completeJson = vi.fn();
  for (const o of outputs) completeJson.mockResolvedValueOnce(o);
  return { model: "fake", completeJson };
}

const question = [{ role: "user" as const, content: "Frage?" }];

describe("verifyAnswer", () => {
  it.each([
    [verdict(true, true), true],
    [verdict(false, true), false],
    [verdict(true, false), false],
    ["kein JSON", false],
    [JSON.stringify({ beantwortet_genau_die_frage: true }), false],
  ])("Urteil %s → bestanden: %s", async (output, passed) => {
    const result = await verifyAnswer(question, "Antwort", [chunk(1)], fakeChat(output));
    expect(result.passed).toBe(passed);
  });
});

describe("buildVerifyMessages", () => {
  it("gibt dem Prüfer nur die zitierten Quellen, den Verlauf, die Frage und die Antwort", () => {
    const history = [
      { role: "user" as const, content: "Wann habt ihr montags offen?" },
      { role: "assistant" as const, content: "8 bis 12 Uhr." },
      { role: "user" as const, content: "Und freitags?" },
    ];
    const [system, user] = buildVerifyMessages(history, "Freitags 8 bis 13 Uhr.", [chunk(2)]);
    expect(system).toEqual({ role: "system", content: VERIFY_SYSTEM_PROMPT });
    expect(user.content).toBe(
      "Quellen:\n\n[1] Dokument 2 > Abschnitt 2\n\nInhalt 2\n\n---\n\n" +
        "Bisheriges Gespräch:\nPatient: Wann habt ihr montags offen?\nAssistent: 8 bis 12 Uhr.\n\n---\n\n" +
        "Frage des Patienten: Und freitags?\n\n---\n\n" +
        "Antwort des Assistenten: Freitags 8 bis 13 Uhr.",
    );
  });
});

// Die Notfallstufe per LLM (049) hat eigene Tests; hier ist sie aus, damit die Reihenfolge der Aufrufe klar bleibt.
describe("answer mit Prüfschritt", () => {
  it("zeigt die Antwort, wenn die Prüfung besteht, und prüft gegen die zitierte Quelle", async () => {
    const chat = fakeChat(llmAnswer, verdict(true, true));
    const { reply, verdict: v } = await answer(question, { chat, embedder, emergencyLlm: false });
    expect(reply).toMatchObject({ type: "answer", text: "Antwort aus Quelle 2." });
    expect(v?.beantwortet_genau_die_frage).toBe(true);
    const [verifyMessages] = vi.mocked(chat.completeJson).mock.calls[1];
    expect(verifyMessages[1].content).toContain("[1] Dokument 2 > Abschnitt 2");
    expect(verifyMessages[1].content).not.toContain("Dokument 1");
  });

  it("übergibt an einen Menschen, wenn die Prüfung scheitert", async () => {
    const { reply } = await answer(question, { chat: fakeChat(llmAnswer, verdict(false, true)), embedder, emergencyLlm: false });
    expect(reply).toEqual({ type: "handover", text: HANDOVER_TEXT });
  });

  it("prüft nicht, wenn schon die erste Antwort eine Übergabe ist", async () => {
    const chat = fakeChat(JSON.stringify({ antwort_steht_in_quellen: false, answer: "", sources: [] }));
    const { reply } = await answer(question, { chat, embedder, emergencyLlm: false });
    expect(reply.type).toBe("handover");
    expect(chat.completeJson).toHaveBeenCalledTimes(1);
  });

  it("lässt sich für den Vergleich in der Evaluation abschalten", async () => {
    const chat = fakeChat(llmAnswer);
    const { reply } = await answer(question, { chat, embedder, verify: false, emergencyLlm: false });
    expect(reply.type).toBe("answer");
    expect(chat.completeJson).toHaveBeenCalledTimes(1);
  });
});
