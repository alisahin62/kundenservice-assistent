// Prüfung eines hochgeladenen Dokuments (DECISIONS.md 036). Ohne Next und Datenbank, damit testbar.

export const MAX_UPLOAD_BYTES = 200 * 1024;

export type UploadCheck = { ok: true; source: string; markdown: string } | { ok: false; error: string };

/** Dateiname als Quelle: nur Kleinbuchstaben, Ziffern und Bindestriche, Endung .md. */
export function toSource(fileName: string): string | null {
  const base = fileName.split(/[\\/]/).pop() ?? "";
  if (!/\.md$/i.test(base)) return null;
  const stem = base
    .slice(0, -3)
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return stem ? `${stem}.md` : null;
}

export function checkUpload(fileName: string, bytes: Uint8Array): UploadCheck {
  const source = toSource(fileName);
  if (!source) return { ok: false, error: "Bitte eine Markdown-Datei (.md) hochladen." };
  if (bytes.byteLength === 0) return { ok: false, error: "Die Datei ist leer." };
  if (bytes.byteLength > MAX_UPLOAD_BYTES) return { ok: false, error: "Die Datei ist größer als 200 KB." };

  let markdown: string;
  try {
    markdown = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, error: "Die Datei ist nicht in UTF-8 gespeichert." };
  }
  if (!/^#\s+\S/m.test(markdown)) {
    return { ok: false, error: "Das Dokument braucht eine Überschrift mit # als Titel." };
  }
  return { ok: true, source, markdown: markdown.replace(/^\uFEFF/, "") };
}
