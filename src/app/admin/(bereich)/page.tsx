// Anfragen: Termin- und Kontaktanfragen, neueste zuerst (DECISIONS.md 037).
import { desc } from "drizzle-orm";
import { Suspense } from "react";
import { getDb } from "@/db";
import { appointmentRequests, contactRequests } from "@/db/schema";
import { requireAdmin } from "@/lib/admin/auth";
import { retentionDays } from "@/lib/retention";
import { cell, formatDate, LIST_LIMIT, Loading, RetentionNote, Table } from "./ui";

export default function RequestsPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold text-brand-900">Anfragen</h1>
      <Suspense fallback={<Loading />}>
        <Requests />
      </Suspense>
    </>
  );
}

async function Requests() {
  await requireAdmin();
  const db = getDb();
  const [appointments, contacts] = await Promise.all([
    db.select().from(appointmentRequests).orderBy(desc(appointmentRequests.createdAt)).limit(LIST_LIMIT),
    db.select().from(contactRequests).orderBy(desc(contactRequests.createdAt)).limit(LIST_LIMIT),
  ]);

  return (
    <>
      <RetentionNote days={retentionDays()} />
      <h2 className="mt-8 mb-3 text-lg font-semibold">Terminanfragen</h2>
      <Table
        head={["Eingang", "Name", "Kontakt", "Patient", "Versicherung", "Grund", "Wunschzeitraum"]}
        empty="Noch keine Terminanfragen."
      >
        {appointments.map((a) => (
          <tr key={a.id}>
            <td className={`${cell} whitespace-nowrap`}>{formatDate(a.createdAt)}</td>
            <td className={cell}>{a.name}</td>
            <td className={`${cell} break-all`}>{a.contact}</td>
            <td className={cell}>{a.patientStatus === "neu" ? "Neupatient" : "bereits Patient"}</td>
            <td className={cell}>{a.insurance}</td>
            <td className={cell}>{a.reason}</td>
            <td className={cell}>{a.preferredTime}</td>
          </tr>
        ))}
      </Table>

      <h2 className="mt-10 mb-3 text-lg font-semibold">Kontaktanfragen</h2>
      <Table head={["Eingang", "Name", "Kontakt", "Nachricht"]} empty="Noch keine Kontaktanfragen.">
        {contacts.map((c) => (
          <tr key={c.id}>
            <td className={`${cell} whitespace-nowrap`}>{formatDate(c.createdAt)}</td>
            <td className={cell}>{c.name}</td>
            <td className={`${cell} break-all`}>{c.contact}</td>
            <td className={`${cell} whitespace-pre-wrap`}>{c.message}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
