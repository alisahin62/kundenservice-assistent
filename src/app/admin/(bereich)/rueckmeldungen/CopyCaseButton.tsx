"use client";

import { useState } from "react";

/** Kopiert einen Entwurf für eval/cases.json in die Zwischenablage (DECISIONS.md 051). */
export function CopyCaseButton({ draft }: { draft: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(draft);
        setCopied(true);
      }}
      className="rounded-md border border-brand-600 px-3 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50"
    >
      {copied ? "Kopiert – in eval/cases.json einfügen" : "Als Testfrage kopieren"}
    </button>
  );
}
