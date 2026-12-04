// Chatverläufe: ein Eintrag pro Gespräch, neueste zuerst (DECISIONS.md 035, 037).
import { count, desc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { getDb } from "@/db";
import { chatMessages, chatSessions } from "@/db/schema";
import { requireAdmin } from "@/lib/admin/auth";
import { retentionDays } from "@/lib/retention";
import { cell, formatDate, LIST_LIMIT, Loading, RetentionNote, Table } from "../ui";

export default function ChatsPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold text-brand-900">Chats</h1>
      <p className="mt-1 mb-6 text-sm text-slate-600">
        Übergaben zeigen, wo der Assistent keine Antwort gefunden hat. Hier lohnt es sich, die Wissensbasis zu ergänzen.
      </p>
      <Suspense fallback={<Loading />}>
        <ChatList />
      </Suspense>
    </>
  );
}

async function ChatList() {
  await requireAdmin();
  const rows = await getDb()
    .select({
      id: chatSessions.id,
      createdAt: chatSessions.createdAt,
      lastMessageAt: chatSessions.lastMessageAt,
      questions: sql<number>`count(*) filter (where ${chatMessages.role} = 'user')`.mapWith(Number),
      handovers: sql<number>`count(*) filter (where ${chatMessages.replyType} = 'handover')`.mapWith(Number),
      emergencies: sql<number>`count(*) filter (where ${chatMessages.replyType} = 'emergency')`.mapWith(Number),
      appointment: sql<boolean>`bool_or(${chatMessages.mode} = 'appointment')`,
      total: count(chatMessages.id),
    })
    .from(chatSessions)
    .leftJoin(chatMessages, eq(chatMessages.sessionId, chatSessions.id))
    .groupBy(chatSessions.id)
    .orderBy(desc(chatSessions.lastMessageAt))
    .limit(LIST_LIMIT);

  return (
    <>
      <RetentionNote days={retentionDays()} />
      <div className="mt-4">
        <Table head={["Beginn", "Letzte Nachricht", "Fragen", "Übergaben", "Hinweise", ""]} empty="Noch keine Chats.">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className={`${cell} whitespace-nowrap`}>{formatDate(r.createdAt)}</td>
              <td className={`${cell} whitespace-nowrap`}>{formatDate(r.lastMessageAt)}</td>
              <td className={cell}>{r.questions}</td>
              <td className={`${cell} ${r.handovers > 0 ? "font-semibold text-amber-800" : ""}`}>{r.handovers}</td>
              <td className={cell}>
                {[r.emergencies > 0 && "Notfallhinweis", r.appointment && "Terminanfrage"].filter(Boolean).join(", ")}
              </td>
              <td className={cell}>
                <Link href={`/admin/chats/${r.id}`} className="text-brand-700 underline underline-offset-4">
                  Ansehen
                </Link>
              </td>
            </tr>
          ))}
        </Table>
      </div>
    </>
  );
}
