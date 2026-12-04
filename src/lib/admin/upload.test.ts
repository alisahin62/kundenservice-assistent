import { describe, expect, it } from "vitest";
import { checkUpload, MAX_UPLOAD_BYTES, toSource } from "./upload";

const utf8 = (s: string) => new TextEncoder().encode(s);

describe("toSource", () => {
  it("macht aus dem Dateinamen einen sauberen Quellnamen", () => {
    expect(toSource("Öffnungszeiten Sommer 2026.MD")).toBe("oeffnungszeiten-sommer-2026.md");
    expect(toSource("C:\\Users\\praxis\\faq.md")).toBe("faq.md");
  });

  it("lehnt andere Endungen und leere Namen ab", () => {
    expect(toSource("preise.pdf")).toBeNull();
    expect(toSource("../.md")).toBeNull();
  });
});

describe("checkUpload", () => {
  it("akzeptiert ein Markdown-Dokument mit Titel", () => {
    expect(checkUpload("urlaub.md", utf8("\uFEFF# Urlaub\n\nVom 1. bis 14. August geschlossen."))).toEqual({
      ok: true,
      source: "urlaub.md",
      markdown: "# Urlaub\n\nVom 1. bis 14. August geschlossen.",
    });
  });

  it.each([
    ["preise.pdf", utf8("# Preise"), "Markdown"],
    ["leer.md", utf8(""), "leer"],
    ["gross.md", new Uint8Array(MAX_UPLOAD_BYTES + 1).fill(65), "200 KB"],
    ["latin1.md", new Uint8Array([0x23, 0x20, 0xe4]), "UTF-8"],
    ["ohne-titel.md", utf8("Nur Text ohne Überschrift"), "Überschrift"],
  ])("lehnt %s ab", (name, bytes, message) => {
    const result = checkUpload(name, bytes);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toContain(message);
  });
});
