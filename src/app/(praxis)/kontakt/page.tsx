import type { Metadata } from "next";
import { ContactForm } from "@/components/ContactForm";

export const metadata: Metadata = { title: "Kontakt – Hausarztpraxis am Elbufer (Demo)" };

export default function KontaktPage() {
  return (
    <main className="mx-auto w-full max-w-xl px-6 py-12 sm:py-16">
      <h1 className="text-4xl font-semibold tracking-tight text-brand-900">Kontakt</h1>
      <p className="mt-4 text-lg leading-8 text-slate-700">
        Schreiben Sie uns Ihr Anliegen. Unser Praxisteam meldet sich innerhalb von zwei Werktagen bei Ihnen.
      </p>
      <div className="mt-8 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-brand-900/5 sm:p-8">
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
          Bitte schreiben Sie hier <strong>keine Gesundheitsdaten</strong> (Beschwerden, Diagnosen, Medikamente).
          Anfragen werden nach sieben Tagen automatisch gelöscht. Im Notfall rufen Sie bitte 112 an.
        </p>
        <ContactForm />
      </div>
    </main>
  );
}
