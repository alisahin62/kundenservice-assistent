import { describe, expect, it } from "vitest";
import { chunkMarkdown } from "./chunking";

const opts = { maxChars: 200, overlapChars: 40 };

/** Text eines Chunks ohne die Kopfzeile. */
const body = (content: string) => content.split("\n\n").slice(1).join("\n\n");

describe("chunkMarkdown", () => {
  it("liest den Titel aus der #-Zeile und macht pro ##-Abschnitt einen Chunk", () => {
    const md = "# Sprechzeiten\n\n## Montag\n\n8 bis 12 Uhr.\n\n## Freitag\n\n8 bis 13 Uhr.\n";
    const { title, chunks } = chunkMarkdown(md, "sprechzeiten.md", opts);

    expect(title).toBe("Sprechzeiten");
    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toEqual({ index: 0, heading: "Montag", content: "Sprechzeiten > Montag\n\n8 bis 12 Uhr." });
    expect(chunks[1].content).toBe("Sprechzeiten > Freitag\n\n8 bis 13 Uhr.");
  });

  it("nutzt den Ersatztitel, wenn keine #-Zeile vorhanden ist", () => {
    const { title, chunks } = chunkMarkdown("## Abschnitt\n\nText.", "datei.md", opts);
    expect(title).toBe("datei.md");
    expect(chunks[0].content).toBe("datei.md > Abschnitt\n\nText.");
  });

  it("behält Text vor der ersten ##-Überschrift mit dem Titel als Kopfzeile", () => {
    const { chunks } = chunkMarkdown("# FAQ\n\nEinleitung.\n\n## Frage\n\nAntwort.", "faq.md", opts);
    expect(chunks.map((c) => c.heading)).toEqual([null, "Frage"]);
    expect(chunks[0].content).toBe("FAQ\n\nEinleitung.");
  });

  it("lässt leere Abschnitte weg", () => {
    const { chunks } = chunkMarkdown("# T\n\n## Leer\n\n## Voll\n\nText.", "t.md", opts);
    expect(chunks.map((c) => c.heading)).toEqual(["Voll"]);
  });

  it("teilt einen zu langen Abschnitt an Absatzgrenzen, kein Chunk ist zu lang", () => {
    const paragraphs = Array.from({ length: 6 }, (_, i) => `Absatz ${i} ` + "wort ".repeat(15));
    const md = `# T\n\n## Lang\n\n${paragraphs.join("\n\n")}`;
    const { chunks } = chunkMarkdown(md, "t.md", opts);

    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) {
      expect(body(c.content).length).toBeLessThanOrEqual(opts.maxChars);
      expect(c.content.startsWith("T > Lang\n\n")).toBe(true);
    }
    // Jeder Absatz landet vollständig in mindestens einem Chunk.
    for (const p of paragraphs) {
      expect(chunks.some((c) => c.content.includes(p.trim()))).toBe(true);
    }
  });

  it("übernimmt beim Teilen das Ende des vorherigen Chunks als Überlappung", () => {
    const paragraphs = Array.from({ length: 4 }, (_, i) => `Absatz${i} ` + "wort ".repeat(20));
    const { chunks } = chunkMarkdown(`## A\n\n${paragraphs.join("\n\n")}`, "t", opts);

    expect(chunks.length).toBeGreaterThan(1);
    const second = body(chunks[1].content);
    expect(second.startsWith("…")).toBe(true);
    // Der übernommene Text stammt wirklich vom Ende des ersten Chunks.
    const overlap = second.slice(1, second.indexOf("\n\n"));
    expect(body(chunks[0].content).endsWith(overlap)).toBe(true);
  });

  it("teilt einen einzelnen zu langen Absatz an Satzgrenzen", () => {
    const sentences = Array.from({ length: 8 }, (_, i) => `Das ist Satz Nummer ${i} mit etwas Inhalt.`);
    const { chunks } = chunkMarkdown(`## A\n\n${sentences.join(" ")}`, "t", opts);

    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(body(c.content).length).toBeLessThanOrEqual(opts.maxChars);
  });

  it("nummeriert Chunks fortlaufend über alle Abschnitte", () => {
    const long = Array.from({ length: 5 }, () => "wort ".repeat(30)).join("\n\n");
    const { chunks } = chunkMarkdown(`## A\n\n${long}\n\n## B\n\nkurz`, "t", opts);
    expect(chunks.map((c) => c.index)).toEqual(chunks.map((_, i) => i));
  });

  it("lehnt eine Überlappung ab, die so groß wie der Chunk ist", () => {
    expect(() => chunkMarkdown("text", "t", { maxChars: 100, overlapChars: 100 })).toThrow();
  });
});
