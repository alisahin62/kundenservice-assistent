// Dokumente der Wissensbasis: hochladen, neu einlesen, löschen (DECISIONS.md 036).
import { and, asc, count, eq } from "drizzle-orm";
import { Suspense } from "react";
import { getDb } from "@/db";
import { chunks, documents } from "@/db/schema";
import { requireAdmin } from "@/lib/admin/auth";
import { getEmbeddingProvider } from "@/lib/llm/embeddings";
import { deleteDocument } from "../../actions";
import { cell, formatDate, Loading, Table } from "../ui";
import { ReindexForm, UploadForm } from "./DocumentForms";

export default function DocumentsPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold text-brand-900">Dokumente</h1>
      <p className="mt-1 mb-6 text-sm text-slate-600">
        Aus diesen Dokumenten beantwortet der Assistent Fragen. Nur Markdown; Abschnitte entstehen an den
        Überschriften mit ##.
      </p>
      <Suspense fallback={<Loading />}>
        <Documents />
      </Suspense>
    </>
  );
}

async function Documents() {
  await requireAdmin();
  const model = getEmbeddingProvider().model;
  const rows = await getDb()
    .select({
      id: documents.id,
      title: documents.title,
      source: documents.source,
      createdAt: documents.createdAt,
      chunkCount: count(chunks.id),
    })
    .from(documents)
    // Nur Abschnitte des aktuellen Modells zählen: Die App sucht auch nur in diesen.
    .leftJoin(chunks, and(eq(chunks.documentId, documents.id), eq(chunks.embeddingModel, model)))
    .groupBy(documents.id)
    .orderBy(asc(documents.source));

  return (
    <div className="space-y-8">
      <section className="rounded-lg border border-slate-200 p-4">
        <h2 className="mb-3 font-semibold">Dokument hochladen</h2>
        <UploadForm />
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <h2 className="font-semibold">
            {rows.length} Dokumente <span className="text-sm font-normal text-slate-500">· Modell {model}</span>
          </h2>
          <ReindexForm />
        </div>
        <Table head={["Titel", "Datei", "Abschnitte", "Angelegt", ""]} empty="Noch keine Dokumente.">
          {rows.map((d) => (
            <tr key={d.id}>
              <td className={cell}>{d.title}</td>
              <td className={`${cell} font-mono text-xs`}>{d.source}</td>
              <td className={`${cell} ${d.chunkCount === 0 ? "font-semibold text-amber-800" : ""}`}>{d.chunkCount}</td>
              <td className={`${cell} whitespace-nowrap`}>{formatDate(d.createdAt)}</td>
              <td className={cell}>
                <details>
                  <summary className="cursor-pointer text-red-700">Löschen</summary>
                  <form action={deleteDocument} className="mt-2">
                    <input type="hidden" name="id" value={d.id} />
                    <button type="submit" className="rounded bg-red-700 px-2 py-1 text-xs text-white hover:bg-red-900">
                      „{d.title}“ wirklich löschen
                    </button>
                  </form>
                </details>
              </td>
            </tr>
          ))}
        </Table>
      </section>
    </div>
  );
}
