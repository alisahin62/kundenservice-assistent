import Link from "next/link";

const hours = [
  ["Montag", "8–12 und 15–18 Uhr"],
  ["Dienstag", "8–12 und 15–18 Uhr"],
  ["Mittwoch", "8–12 Uhr"],
  ["Donnerstag", "8–12 und 15–19 Uhr"],
  ["Freitag", "8–13 Uhr"],
];

const CARD = "rounded-2xl bg-white p-6 shadow-sm ring-1 ring-brand-900/5 sm:p-8";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-12 sm:py-16">
      <section className="max-w-2xl">
        <h1 className="text-4xl font-semibold tracking-tight text-balance text-brand-900 sm:text-5xl">
          Ihre Hausarztpraxis in Altona
        </h1>
        {/* Dekorative Wellenlinie: die Elbe vor der Tür. */}
        <svg aria-hidden="true" viewBox="0 0 120 12" className="mt-5 h-3 w-28 text-brand-600" fill="none">
          <path
            d="M2 6c9.5-5 19-5 29 0s19.5 5 29 0 19-5 29 0 19.5 5 29 0"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
        <p className="mt-5 text-lg leading-8 text-slate-700">
          Allgemeinmedizin für Erwachsene: Vorsorge, Impfungen, Betreuung chronischer Erkrankungen und Hausbesuche.
          Fragen zu Sprechzeiten, Rezepten oder Abläufen beantwortet unser Chat-Assistent unten rechts.
        </p>
      </section>

      <div className="mt-12 grid gap-6 sm:grid-cols-2">
        <section className={CARD}>
          <h2 className="text-lg font-semibold text-brand-900">Sprechzeiten</h2>
          <dl className="mt-4 divide-y divide-brand-100">
            {hours.map(([day, time]) => (
              <div key={day} className="flex justify-between gap-4 py-2.5">
                <dt className="text-slate-600">{day}</dt>
                <dd className="text-right font-medium tabular-nums">{time}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 rounded-xl bg-brand-50 px-4 py-3 text-sm leading-6 text-brand-900">
            Offene Sprechstunde ohne Termin: Mo–Fr 8:00–9:30 Uhr.
          </p>
        </section>

        <section className={CARD}>
          <h2 className="text-lg font-semibold text-brand-900">So erreichen Sie uns</h2>
          <p className="mt-4 leading-7">
            Am Elbufer 12, 1. Stock (mit Aufzug)
            <br />
            22767 Hamburg
            <br />
            Telefon 040 66969 120
          </p>
          <Link
            href="/kontakt"
            className="mt-6 inline-flex min-h-11 items-center rounded-full bg-brand-700 px-5 font-medium text-white hover:bg-brand-900"
          >
            Zum Kontaktformular
          </Link>
        </section>
      </div>
    </main>
  );
}
