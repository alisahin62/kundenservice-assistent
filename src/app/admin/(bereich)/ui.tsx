// Kleine gemeinsame Bausteine der Admin-Seiten.
import type { ReactNode } from "react";

const DATE = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Berlin",
});

export const formatDate = (d: Date) => DATE.format(d);

export const LIST_LIMIT = 50;

/** Hinweis auf die Löschfrist (DECISIONS.md 039). Nur innerhalb von Suspense nutzen: liest .env zur Laufzeit. */
export function RetentionNote({ days }: { days: number }) {
  return (
    <p className="mt-1 text-sm text-slate-600">
      Einträge werden {days} Tage nach dem letzten Eingang automatisch gelöscht. Was länger gebraucht wird, bitte ins
      Praxisverwaltungssystem übernehmen.
    </p>
  );
}

export function Loading() {
  return <p className="text-sm text-slate-500">Wird geladen …</p>;
}

export function Table({ head, children, empty }: { head: string[]; children: ReactNode[]; empty: string }) {
  if (children.length === 0) return <p className="text-sm text-slate-500">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-slate-600">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-3 py-2 font-medium whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 align-top">{children}</tbody>
      </table>
    </div>
  );
}

export const cell = "px-3 py-2";
