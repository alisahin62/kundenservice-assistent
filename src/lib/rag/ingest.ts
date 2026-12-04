// Ein Dokument einlesen: chunken, einbetten, speichern (DECISIONS.md 017).
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { chunks, documents } from "@/db/schema";
import type { EmbeddingProvider } from "@/lib/llm/embeddings";
import { chunkMarkdown, DEFAULT_CHUNK_OPTIONS, type ChunkOptions } from "./chunking";

const EMBED_BATCH_SIZE = 32;

export interface IngestResult {
  source: string;
  title: string;
  chunkCount: number;
}

export async function ingestDocument(
  source: string,
  markdown: string,
  embedder: EmbeddingProvider,
  options: ChunkOptions = DEFAULT_CHUNK_OPTIONS,
): Promise<IngestResult> {
  const { title, chunks: parts } = chunkMarkdown(markdown, source, options);

  // Embeddings vor der Transaktion berechnen: die Transaktion soll nicht auf das Netzwerk warten.
  const vectors: number[][] = [];
  for (let i = 0; i < parts.length; i += EMBED_BATCH_SIZE) {
    const batch = parts.slice(i, i + EMBED_BATCH_SIZE).map((p) => p.content);
    vectors.push(...(await embedder.embed(batch)));
  }

  await getDb().transaction(async (tx) => {
    const [doc] = await tx
      .insert(documents)
      .values({ title, source, content: markdown })
      .onConflictDoUpdate({ target: documents.source, set: { title, content: markdown } })
      .returning({ id: documents.id });

    // Alte Chunks dieses Dokuments für dieses Modell ersetzen. Andere Modelle bleiben unberührt.
    await tx
      .delete(chunks)
      .where(and(eq(chunks.documentId, doc.id), eq(chunks.embeddingModel, embedder.model)));

    if (parts.length > 0) {
      await tx.insert(chunks).values(
        parts.map((p, i) => ({
          documentId: doc.id,
          chunkIndex: p.index,
          content: p.content,
          embedding: vectors[i],
          embeddingModel: embedder.model,
        })),
      );
    }
  });

  return { source, title, chunkCount: parts.length };
}
