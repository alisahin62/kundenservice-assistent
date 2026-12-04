import Link from "next/link";

const hours = [
  ["Montag", "8–12 und 15–18 Uhr"],
  ["Dienstag", "8–12 und 15–18 Uhr"],
  ["Mittwoch", "8–12 Uhr"],
  ["Donnerstag", "8–12 und 15–19 Uhr"],
  ["Freitag", "8–13 Uhr"],
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-12">
      <section className="max-w-2xl">
        <h1 className="text-4xl font-semibold tracking-tight text-brand-900">Ihre Hausarztpraxis in Altona</h1>
        <p className="mt-4 text-lg text-slate-700">
          Allgemeinmedizin für Erwachsene: Vorsorge, Impfungen, Betreuung chronischer Erkrankungen und Hausbesuche.
          Fragen zu Sprechzeiten, Rezepten oder Abläufen beantwortet unser Chat-Assistent unten rechts.
        </p>
      </section>

      <div className="mt-12 grid gap-8 sm:grid-cols-2">
        <section className="rounded-lg border border-brand-100 p-6">
          <h2 className="font-semibold text-brand-900">Sprechzeiten</h2>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
            {hours.map(([day, time]) => (
              <div key={day} className="contents">
                <dt className="text-slate-600">{day}</dt>
                <dd>{time}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-slate-600">Offene Sprechstunde ohne Termin: Mo–Fr 8:00–9:30 Uhr.</p>
        </section>

        <section className="rounded-lg border border-brand-100 p-6">
          <h2 className="font-semibold text-brand-900">So erreichen Sie uns</h2>
          <p className="mt-3 text-sm leading-6">
            Am Elbufer 12, 1. Stock (mit Aufzug)
            <br />
            22767 Hamburg
            <br />
            Telefon 040 66969 120
          </p>
          <Link href="/kontakt" className="mt-4 inline-block text-sm font-medium text-brand-700 underline underline-offset-4">
            Zum Kontaktformular
          </Link>
        </section>
      </div>
    </main>
  );
}
