// Rückmeldungen der Patienten zu Antworten (DECISIONS.md 051): 👎-Antworten werden zu neuen Testfragen.
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { toEvalCaseDraft } from "@/lib/admin/conversation";
import { loadFeedback } from "@/lib/admin/insights";
import { retentionDays } from "@/lib/retention";
import { formatDate, Loading, RetentionNote } from "../ui";
import { CopyCaseButton } from "./CopyCaseButton";

export default function FeedbackPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold text-brand-900">Rückmeldungen</h1>
      <p className="mt-1 mb-6 max-w-3xl text-sm text-slate-600">
        Antworten, die Patienten mit 👎 bewertet haben. Ist eine Antwort falsch, die Wissensbasis unter Dokumente
        korrigieren und die Frage als Testfrage übernehmen: Dann prüft die Evaluation künftig, dass der Fehler nicht
        wiederkommt.
      </p>
      <Suspense fallback={<Loading />}>
        <FeedbackList />
      </Suspense>
    </>
  );
}

async function FeedbackList() {
  await requireAdmin();
  const { up, down, downRated } = await loadFeedback();
  return (
    <>
      <RetentionNote days={retentionDays()} />
      <p className="mt-4 text-sm">
        <span className="font-semibold">{up}</span> × 👍 · <span className="font-semibold">{down}</span> × 👎
      </p>
      {downRated.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">Keine Antwort mit 👎 bewertet.</p>
      ) : (
        <ul className="mt-4 max-w-3xl space-y-4">
          {downRated.map((r) => (
            <li key={r.id} className="rounded-lg border border-slate-200 p-4 text-sm">
              <p className="text-xs text-slate-500">{formatDate(r.createdAt)}</p>
              <p className="mt-2">
                <span className="text-slate-500">Frage: </span>
                {r.question}
              </p>
              <p className="mt-2 rounded bg-brand-50 px-3 py-2">{r.answer}</p>
              {r.sources.length > 0 && <p className="mt-2 text-xs text-slate-500">Quellen: {r.sources.join(" · ")}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <CopyCaseButton draft={toEvalCaseDraft(r.history, r.id)} />
                <Link href={`/admin/chats/${r.sessionId}`} className="text-brand-700 underline underline-offset-4">
                  Ganzen Chat ansehen
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
