// Öffentliche Seiten der Praxis: mit Kopfzeile, Fußzeile und Chat-Widget. Der Admin-Bereich hat sein eigenes Layout.
import Link from "next/link";
import { Suspense } from "react";
import { ChatWidget } from "@/components/ChatWidget";
import { ProcessingNote } from "@/components/ProcessingNote";

export default function PraxisLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="border-b border-brand-100 bg-white">
        <nav className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 rounded-md font-semibold whitespace-nowrap text-brand-900 sm:gap-3">
            <span aria-hidden="true" className="flex size-8 items-center sm:size-9 justify-center rounded-xl bg-brand-700 text-white">
              <svg viewBox="0 0 20 20" className="size-4" fill="currentColor">
                <path d="M8 2h4v6h6v4h-6v6H8v-6H2V8h6z" />
              </svg>
            </span>
            Hausarztpraxis am Elbufer
          </Link>
          <Link
            href="/kontakt"
            className="inline-flex min-h-11 items-center rounded-full px-3 font-medium text-brand-700 sm:px-4 hover:bg-brand-50"
          >
            Kontakt
          </Link>
        </nav>
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
      {/* Unten genug Platz, damit der Chat-Button die Hinweise nie verdeckt. */}
      <footer className="border-t border-brand-100 bg-white px-6 pt-8 pb-28 text-center text-brand-900">
        <div className="mx-auto max-w-4xl">
          <p className="text-base">
            Im Notfall: <strong className="text-red-800">112</strong> · Ärztlicher Bereitschaftsdienst:{" "}
            <strong>116117</strong>
          </p>
          <Suspense>
            <ProcessingNote />
          </Suspense>
        </div>
      </footer>
      <ChatWidget />
    </>
  );
}
