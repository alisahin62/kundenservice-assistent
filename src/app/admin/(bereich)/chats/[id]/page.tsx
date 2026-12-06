// Ein einzelnes Gespräch mit Antwortart und Quellen.
import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { getDb } from "@/db";
import { chatMessages } from "@/db/schema";
import { requireAdmin } from "@/lib/admin/auth";
import { formatDate, Loading } from "../../ui";

const REPLY_LABELS: Record<string, string> = {
  answer: "Antwort",
  handover: "Übergabe",
  emergency: "Notfallhinweis",
  appointment_question: "Rückfrage Termin",
  appointment_draft: "Terminentwurf",
};

export default function ChatPage({ params }: PageProps<"/admin/chats/[id]">) {
  return (
    <>
      <Link href="/admin/chats" className="text-sm text-brand-700 underline underline-offset-4">
        ← Alle Chats
      </Link>
      <h1 className="mt-3 mb-6 text-2xl font-semibold text-brand-900">Chatverlauf</h1>
      <Suspense fallback={<Loading />}>
        <Conversation params={params} />
      </Suspense>
    </>
  );
}

async function Conversation({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();

  const messages = await getDb()
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.sessionId, id.data))
    .orderBy(asc(chatMessages.createdAt), asc(chatMessages.id));
  if (messages.length === 0) notFound();

  return (
    <ol className="max-w-2xl space-y-3 text-sm">
      {messages.map((m) => (
        <li
          key={m.id}
          className={m.role === "user" ? "ml-12 rounded-lg bg-slate-100 px-3 py-2" : "mr-12 rounded-lg bg-brand-50 px-3 py-2"}
        >
          <p className="mb-1 text-xs text-slate-500">
            {m.role === "user" ? "Patient" : `Assistent · ${REPLY_LABELS[m.replyType ?? ""] ?? m.replyType}`}
            {m.mode === "appointment" && " · Terminmodus"}
            {m.handoverReason === "pruefung" && " · vom Prüfschritt abgefangen"}
            {m.feedback === "up" && " · 👍"}
            {m.feedback === "down" && " · 👎"} · {formatDate(m.createdAt)}
          </p>
          <p className="whitespace-pre-wrap">{m.content}</p>
          {m.sources && m.sources.length > 0 && (
            <p className="mt-1 text-xs text-slate-500">Quellen: {m.sources.join(" · ")}</p>
          )}
        </li>
      ))}
    </ol>
  );
}
