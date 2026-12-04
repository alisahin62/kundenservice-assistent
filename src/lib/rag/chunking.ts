// Zerlegt ein Markdown-Dokument in Chunks entlang der ##-Überschriften.
// Zu lange Abschnitte werden an Absatz- und Satzgrenzen geteilt (DECISIONS.md 015, 016).

export interface ChunkOptions {
  /** Maximale Länge des Textes eines Chunks in Zeichen (ohne Kopfzeile). */
  maxChars: number;
  /** So viele Zeichen vom Ende eines Chunks übernimmt der nächste, wenn ein Abschnitt geteilt wird. */
  overlapChars: number;
}

export const DEFAULT_CHUNK_OPTIONS: ChunkOptions = { maxChars: 800, overlapChars: 100 };

export interface Chunk {
  index: number;
  /** Überschrift des Abschnitts oder null für Text vor der ersten ##-Überschrift. */
  heading: string | null;
  /** Kopfzeile "Titel > Abschnitt" plus Text. Genau das wird eingebettet. */
  content: string;
}

export interface ParsedDocument {
  title: string;
  chunks: Chunk[];
}

interface Section {
  heading: string | null;
  body: string;
}

export function chunkMarkdown(
  markdown: string,
  fallbackTitle: string,
  options: ChunkOptions = DEFAULT_CHUNK_OPTIONS,
): ParsedDocument {
  if (options.overlapChars >= options.maxChars) {
    throw new Error("overlapChars muss kleiner als maxChars sein.");
  }
  const { title, sections } = splitSections(markdown, fallbackTitle);

  const chunks: Chunk[] = [];
  for (const section of sections) {
    const header = section.heading ? `${title} > ${section.heading}` : title;
    for (const text of splitText(section.body, options)) {
      chunks.push({ index: chunks.length, heading: section.heading, content: `${header}\n\n${text}` });
    }
  }
  return { title, chunks };
}

/** Liest den #-Titel und teilt den Rest an den ##-Überschriften. */
function splitSections(markdown: string, fallbackTitle: string): { title: string; sections: Section[] } {
  let title = fallbackTitle;
  let titleFound = false;
  const sections: Section[] = [];
  let current: Section = { heading: null, body: "" };

  for (const line of markdown.replace(/\r\n/g, "\n").split("\n")) {
    const h1 = line.match(/^#\s+(.+)$/);
    const h2 = line.match(/^##\s+(.+)$/);
    // Nur eine #-Zeile ganz am Anfang ist der Titel.
    if (h1 && !titleFound && sections.length === 0 && current.body.trim() === "") {
      title = h1[1].trim();
      titleFound = true;
    } else if (h2) {
      sections.push(current);
      current = { heading: h2[1].trim(), body: "" };
    } else {
      current.body += line + "\n";
    }
  }
  sections.push(current);

  // Leere Abschnitte (z. B. kein Text zwischen Titel und erster ##-Überschrift) fallen weg.
  return {
    title,
    sections: sections.map((s) => ({ ...s, body: s.body.trim() })).filter((s) => s.body !== ""),
  };
}

/** Teilt einen Abschnitt in Stücke von höchstens maxChars, bevorzugt an Absatzgrenzen. */
function splitText(body: string, { maxChars, overlapChars }: ChunkOptions): string[] {
  if (body.length <= maxChars) return [body];

  // Kleinste Einheiten: Absätze; ein zu langer Absatz wird in Sätze zerlegt,
  // ein zu langer Satz notfalls hart geschnitten.
  const units = body
    .split(/\n\s*\n/)
    .flatMap((p) => (p.length <= maxChars ? [p] : p.split(/(?<=[.!?])\s+/)))
    .flatMap((u) => (u.length <= maxChars ? [u] : hardSplit(u, maxChars)))
    .map((u) => u.trim())
    .filter((u) => u !== "");

  const pieces: string[] = [];
  let current = "";
  for (const unit of units) {
    const candidate = current ? `${current}\n\n${unit}` : unit;
    if (candidate.length <= maxChars) {
      current = candidate;
      continue;
    }
    pieces.push(current);
    const overlap = tail(current, overlapChars);
    current = overlap && overlap.length + 2 + unit.length <= maxChars ? `${overlap}\n\n${unit}` : unit;
  }
  if (current) pieces.push(current);
  return pieces;
}

/** Die letzten maxLength Zeichen, beginnend an einer Wortgrenze, mit "…" markiert. */
function tail(text: string, maxLength: number): string {
  if (maxLength <= 0) return "";
  if (text.length <= maxLength) return text;
  const cut = text.slice(-maxLength);
  const firstSpace = cut.search(/\s/);
  const rest = firstSpace === -1 ? "" : cut.slice(firstSpace).trim();
  return rest ? `…${rest}` : "";
}

function hardSplit(text: string, size: number): string[] {
  const parts: string[] = [];
  for (let i = 0; i < text.length; i += size) parts.push(text.slice(i, i + size));
  return parts;
}
