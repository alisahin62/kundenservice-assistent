// Wissenslücken (DECISIONS.md 051): Fragen ohne Antwort, nach Ähnlichkeit gruppiert.
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { type HandoverQuestion, loadHandoverQuestions } from "@/lib/admin/insights";
import { type GapGroup, groupBySimilarity } from "@/lib/gaps";
import { getEmbeddingProvider } from "@/lib/llm/embeddings";
import { logError } from "@/lib/log";
import { retentionDays } from "@/lib/retention";
import { Loading, RetentionNote } from "../ui";

const EMBED_BATCH = 50;
const EXAMPLES = 3;

export default function GapsPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold text-brand-900">Wissenslücken</h1>
      <p className="mt-1 mb-6 max-w-3xl text-sm text-slate-600">
        Fragen, zu denen der Assistent keine Antwort hatte, nach Thema gruppiert. Häufige Themen lassen sich mit einem
        neuen Dokument unter Dokumente schließen. Nicht jede Gruppe ist eine Lücke: Medizinische Fragen beantwortet der
        Assistent absichtlich nie.
      </p>
      <Suspense fallback={<Loading />}>
        <GapReport />
      </Suspense>
    </>
  );
}

async function embedAll(texts: string[]): Promise<number[][]> {
  const embedder = getEmbeddingProvider();
  const vectors: number[][] = [];
  for (let i = 0; i < texts.length; i += EMBED_BATCH) {
    vectors.push(...(await embedder.embed(texts.slice(i, i + EMBED_BATCH))));
  }
  return vectors;
}

async function GapReport() {
  await requireAdmin();
  const questions = await loadHandoverQuestions();
  let groups: GapGroup<HandoverQuestion>[] | null = null;
  if (questions.length > 0) {
    try {
      const vectors = await embedAll(questions.map((q) => q.question));
      groups = groupBySimilarity(questions.map((q, i) => ({ vector: vectors[i], data: q })));
    } catch (err) {
      logError("gaps embed error", err);
    }
  }

  return (
    <>
      <RetentionNote days={retentionDays()} />
      {questions.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">Keine Übergaben im Zeitraum.</p>
      ) : groups === null ? (
        <>
          <p className="mt-4 text-sm text-amber-800">
            Gruppieren ist gerade nicht möglich (Embedding-Modell nicht erreichbar). Hier die Fragen ungruppiert:
          </p>
          <ul className="mt-2 list-disc pl-5 text-sm">
            {questions.map((q) => (
              <li key={q.answerId}>{q.question}</li>
            ))}
          </ul>
        </>
      ) : (
        <Groups groups={groups} total={questions.length} />
      )}
    </>
  );
}

function Groups({ groups, total }: { groups: GapGroup<HandoverQuestion>[]; total: number }) {
  const repeated = groups.filter((g) => g.members.length > 1);
  const single = groups.filter((g) => g.members.length === 1).map((g) => g.representative);
  return (
    <>
      <p className="mt-4 text-sm">
        {total} Fragen ohne Antwort, {repeated.length} {repeated.length === 1 ? "Thema" : "Themen"} mehrfach gefragt.
      </p>
      <ol className="mt-4 max-w-3xl space-y-3">
        {repeated.map((g) => {
          const checked = g.members.filter((m) => m.reason === "pruefung").length;
          return (
            <li key={g.representative.answerId} className="rounded-lg border border-slate-200 p-4 text-sm">
              <p>
                <span className="mr-2 rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                  {g.members.length}×
                </span>
                <span className="font-medium">{g.representative.question}</span>
              </p>
              <ul className="mt-2 space-y-1 text-slate-600">
                {g.members
                  .filter((m) => m !== g.representative)
                  .slice(0, EXAMPLES)
                  .map((m) => (
                    <li key={m.answerId}>
                      „{m.question}“{" "}
                      <Link href={`/admin/chats/${m.sessionId}`} className="text-brand-700 underline underline-offset-4">
                        Chat
                      </Link>
                    </li>
                  ))}
              </ul>
              {checked > 0 && (
                <p className="mt-2 text-xs text-slate-500">
                  {checked} davon hat der Prüfschritt abgefangen: Dort gab es eine Antwort, die nicht belegt war. Eher ein
                  Modellfehler als eine fehlende Information.
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {single.length > 0 && (
        <details className="mt-6 max-w-3xl text-sm">
          <summary className="cursor-pointer text-slate-600">{single.length} einzelne Fragen</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {single.map((q) => (
              <li key={q.answerId}>
                {q.question}{" "}
                <Link href={`/admin/chats/${q.sessionId}`} className="text-brand-700 underline underline-offset-4">
                  Chat
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
