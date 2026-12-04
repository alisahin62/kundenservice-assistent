// Öffentliche Seiten der Praxis: mit Kopfzeile, Fußzeile und Chat-Widget. Der Admin-Bereich hat sein eigenes Layout.
import Link from "next/link";
import { Suspense } from "react";
import { ChatWidget } from "@/components/ChatWidget";
import { ProcessingNote } from "@/components/ProcessingNote";

export default function PraxisLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="border-b border-brand-100">
        <nav className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <Link href="/" className="font-semibold text-brand-900">
            Hausarztpraxis am Elbufer
          </Link>
          <Link href="/kontakt" className="text-sm text-brand-700 underline-offset-4 hover:underline">
            Kontakt
          </Link>
        </nav>
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
      <footer className="border-t border-brand-100 px-6 py-6 text-center text-sm text-slate-600">
        Im Notfall: <strong>112</strong> · Ärztlicher Bereitschaftsdienst: <strong>116117</strong>
        <Suspense>
          <ProcessingNote />
        </Suspense>
      </footer>
      <ChatWidget />
    </>
  );
}
