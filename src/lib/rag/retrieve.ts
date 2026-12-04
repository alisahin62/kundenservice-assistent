// Vektorsuche über die Chunks (DECISIONS.md 018).
import { asc, cosineDistance, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { chunks, documents } from "@/db/schema";
import type { EmbeddingProvider } from "@/lib/llm/embeddings";

export const DEFAULT_TOP_K = 4;

export interface RetrievedChunk {
  chunkId: number;
  source: string;
  title: string;
  content: string;
  /** 1 = gleiche Richtung, 0 = keine Ähnlichkeit. Nur zur Analyse, nicht als Filter. */
  similarity: number;
}

export async function retrieve(
  query: string,
  embedder: EmbeddingProvider,
  topK: number = DEFAULT_TOP_K,
): Promise<RetrievedChunk[]> {
  const [vector] = await embedder.embed([query]);
  const distance = cosineDistance(chunks.embedding, vector);

  const rows = await getDb()
    .select({
      chunkId: chunks.id,
      source: documents.source,
      title: documents.title,
      content: chunks.content,
      distance,
    })
    .from(chunks)
    .innerJoin(documents, eq(chunks.documentId, documents.id))
    // Nur Vektoren desselben Modells sind vergleichbar (DECISIONS.md 006).
    .where(eq(chunks.embeddingModel, embedder.model))
    .orderBy(asc(distance))
    .limit(topK);

  return rows.map(({ distance, ...r }) => ({ ...r, similarity: 1 - Number(distance) }));
}
