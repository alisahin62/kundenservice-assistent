"use server";
// Server Actions des Admin-Bereichs (DECISIONS.md 037). Jede Action prüft selbst den Login.
import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { documents } from "@/db/schema";
import { endSession, requireAdmin, startSession } from "@/lib/admin/auth";
import { passwordMatches } from "@/lib/admin/session";
import { checkUpload } from "@/lib/admin/upload";
import { getEmbeddingProvider } from "@/lib/llm/embeddings";
import { requireEnv } from "@/lib/llm/http";
import { ingestDocument } from "@/lib/rag/ingest";
import { logError } from "@/lib/log";

export type LoginState = { error?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const password = String(formData.get("password") ?? "");
  if (!passwordMatches(password, requireEnv("ADMIN_PASSWORD"))) {
    // Bremst Ausprobieren. Kein Log mit Eingabe oder IP-Adresse.
    await new Promise((resolve) => setTimeout(resolve, 1000));
    console.warn("admin login failed");
    return { error: "Das Passwort ist falsch." };
  }
  await startSession();
  console.info("admin login ok");
  redirect("/admin");
}

export async function logout(): Promise<void> {
  await requireAdmin();
  await endSession();
  redirect("/admin/login");
}

export type DocumentState = { message?: string; error?: string };

const sections = (n: number) => (n === 1 ? "1 Abschnitt" : `${n} Abschnitte`);

/** Lädt ein Markdown-Dokument hoch und liest es sofort ein (DECISIONS.md 036). Gleicher Name = ersetzen. */
export async function uploadDocument(_prev: DocumentState, formData: FormData): Promise<DocumentState> {
  await requireAdmin();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Bitte eine Datei auswählen." };

  const check = checkUpload(file.name, new Uint8Array(await file.arrayBuffer()));
  if (!check.ok) return { error: check.error };

  try {
    const result = await ingestDocument(check.source, check.markdown, getEmbeddingProvider());
    console.info(`admin upload source=${result.source} chunks=${result.chunkCount}`);
    refresh();
    return { message: `„${result.title}“ gespeichert und eingelesen (${sections(result.chunkCount)}).` };
  } catch (err) {
    logError("admin upload error", err);
    return { error: "Einlesen fehlgeschlagen. Läuft das Embedding-Modell?" };
  }
}

/** Liest alle Dokumente aus der Datenbank neu ein, z. B. nach einer Änderung am Chunking. */
export async function reindexAll(): Promise<DocumentState> {
  await requireAdmin();
  const embedder = getEmbeddingProvider();
  const docs = await getDb().select({ source: documents.source, content: documents.content }).from(documents);
  try {
    let chunkCount = 0;
    for (const doc of docs) chunkCount += (await ingestDocument(doc.source, doc.content, embedder)).chunkCount;
    console.info(`admin reindex docs=${docs.length} chunks=${chunkCount}`);
    refresh();
    return { message: `${docs.length} Dokumente neu eingelesen (${sections(chunkCount)}).` };
  } catch (err) {
    logError("admin reindex error", err);
    return { error: "Neu einlesen fehlgeschlagen. Läuft das Embedding-Modell?" };
  }
}

/** Löscht ein Dokument. Seine Abschnitte verschwinden mit (ON DELETE CASCADE). */
export async function deleteDocument(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return;
  await getDb().delete(documents).where(eq(documents.id, id));
  console.info(`admin delete document id=${id}`);
  refresh();
}
