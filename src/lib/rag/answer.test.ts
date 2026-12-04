import { describe, expect, it } from "vitest";
import type { ChatMessage, ChatProvider } from "@/lib/llm/chat";
import type { EmbeddingProvider } from "@/lib/llm/embeddings";
import {
  answer,
  buildMessages,
  buildRetrievalQuery,
  EMERGENCY_TEXT,
  HANDOVER_TEXT,
  MAX_HISTORY,
  parseLlmAnswer,
  SYSTEM_PROMPT,
} from "./answer";
import type { RetrievedChunk } from "./retrieve";

const chunk = (n: number): RetrievedChunk => ({
  chunkId: n,
  source: `doc${n}.md`,
  title: `Dokument ${n}`,
  content: `Dokument ${n} > Abschnitt ${n}\n\nInhalt ${n}`,
  similarity: 0.5,
});
const retrieved = [chunk(1), chunk(2), chunk(3)];

describe("buildRetrievalQuery", () => {
  it("nutzt die letzten zwei Nachrichten des Nutzers", () => {
    const history: ChatMessage[] = [
      { role: "user", content: "Was kostet ein Attest?" },
      { role: "assistant", content: "20 Euro." },
      { role: "user", content: "Wann habt ihr Montag offen?" },
      { role: "assistant", content: "8 bis 12 Uhr." },
      { role: "user", content: "Und freitags?" },
    ];
    expect(buildRetrievalQuery(history)).toBe("Wann habt ihr Montag offen?\nUnd freitags?");
  });
});

describe("buildMessages", () => {
  it("setzt Systemprompt, nummerierte Quellen und die Frage zu genau zwei Nachrichten zusammen", () => {
    const msgs = buildMessages([{ role: "user", content: "Frage?" }], retrieved);
    expect(msgs).toHaveLength(2);
    expect(msgs[0]).toEqual({ role: "system", content: SYSTEM_PROMPT });
    expect(msgs[1].role).toBe("user");
    expect(msgs[1].content).toContain("[1] Dokument 1 > Abschnitt 1");
    expect(msgs[1].content).toContain("[3] Dokument 3 > Abschnitt 3");
    expect(msgs[1].content).not.toContain("Bisheriges Gespräch");
    expect(msgs[1].content.endsWith("Aktuelle Frage: Frage?")).toBe(true);
  });

  it("nimmt höchstens MAX_HISTORY - 1 frühere Nachrichten als Verlauf auf", () => {
    const history: ChatMessage[] = Array.from({ length: 11 }, (_, i) => ({
      role: i % 2 === 0 ? "user" : "assistant",
      content: `Nachricht ${i}`,
    }));
    const { content } = buildMessages(history, retrieved)[1];
    const earlier = content.split("Bisheriges Gespräch:\n")[1].split("\n\n---")[0].split("\n");

    expect(earlier).toHaveLength(MAX_HISTORY - 1);
    // Ungerade Indizes sind Antworten des Assistenten.
    expect(earlier[0]).toBe("Assistent: Nachricht 5");
    expect(earlier[1]).toBe("Patient: Nachricht 6");
    expect(earlier.at(-1)).toBe("Assistent: Nachricht 9");
    expect(content.endsWith("Aktuelle Frage: Nachricht 10")).toBe(true);
  });
});

describe("parseLlmAnswer", () => {
  const raw = (o: unknown) => JSON.stringify(o);

  it("gibt Antwort und genau die genannten Quellen zurück", () => {
    const reply = parseLlmAnswer(raw({ antwort_steht_in_quellen: true, answer: " 20 Euro. ", sources: [2] }), retrieved);
    expect(reply).toEqual({
      type: "answer",
      text: "20 Euro.",
      sources: [{ source: "doc2.md", title: "Dokument 2", section: "Dokument 2 > Abschnitt 2" }],
    });
  });

  it("verwirft erfundene und doppelte Quellennummern", () => {
    const reply = parseLlmAnswer(raw({ antwort_steht_in_quellen: true, answer: "Ja.", sources: [0, 1, 1, 7] }), retrieved);
    expect(reply.type === "answer" && reply.sources.map((s) => s.source)).toEqual(["doc1.md"]);
  });

  it("lehnt das alte Feld answerable ab (Schema ist streng)", () => {
    const old = JSON.stringify({ answerable: true, answer: "Ja.", sources: [1] });
    expect(parseLlmAnswer(old, retrieved).type).toBe("handover");
  });

  it("übergibt an einen Menschen, wenn das LLM ablehnt", () => {
    const reply = parseLlmAnswer(raw({ antwort_steht_in_quellen: false, answer: "", sources: [] }), retrieved);
    expect(reply).toEqual({ type: "handover", text: HANDOVER_TEXT });
  });

  it("übergibt an einen Menschen, wenn eine Antwort keine gültige Quelle hat", () => {
    const reply = parseLlmAnswer(raw({ antwort_steht_in_quellen: true, answer: "Ja.", sources: [9] }), retrieved);
    expect(reply.type).toBe("handover");
  });

  it.each(["kein json", "{}", raw({ antwort_steht_in_quellen: "ja", answer: "x", sources: [] })])(
    "übergibt an einen Menschen bei ungültiger Ausgabe: %s",
    (bad) => {
      expect(parseLlmAnswer(bad, retrieved).type).toBe("handover");
    },
  );
});

describe("answer", () => {
  const failingChat: ChatProvider = {
    model: "test",
    completeJson: () => Promise.reject(new Error("LLM darf nicht aufgerufen werden")),
  };
  const failingEmbedder: EmbeddingProvider = {
    model: "test",
    embed: () => Promise.reject(new Error("Suche darf nicht aufgerufen werden")),
  };

  it("antwortet bei einem Notfall fest, ohne Suche und ohne LLM", async () => {
    const result = await answer([{ role: "user", content: "Ich habe Brustschmerzen" }], {
      chat: failingChat,
      embedder: failingEmbedder,
    });
    expect(result.reply).toEqual({ type: "emergency", text: EMERGENCY_TEXT });
  });

  it("lehnt einen Verlauf ab, der nicht mit einer Nutzernachricht endet", async () => {
    await expect(
      answer([{ role: "assistant", content: "Hallo" }], { chat: failingChat, embedder: failingEmbedder }),
    ).rejects.toThrow();
  });
});

