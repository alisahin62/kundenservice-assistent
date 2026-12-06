// Kleine Abstraktion über Embedding-Anbieter (DECISIONS.md 005, 006, 008).
import { EMBEDDING_DIMENSIONS } from "@/db/schema";
import { getProviderName, postJson, requireEnv } from "./http";
import { SafeError } from "@/lib/log";

export interface EmbeddingProvider {
  /** Eindeutiger Name inkl. Anbieter, z. B. "ollama/bge-m3". Wird pro Chunk gespeichert. */
  readonly model: string;
  embed(texts: string[]): Promise<number[][]>;
}

function checkDimensions(vectors: number[][], model: string): number[][] {
  for (const v of vectors) {
    if (v.length !== EMBEDDING_DIMENSIONS) {
      throw new SafeError(`${model} liefert ${v.length} statt ${EMBEDDING_DIMENSIONS} Dimensionen.`);
    }
  }
  return vectors;
}

export function ollamaEmbeddings(baseUrl: string, model: string): EmbeddingProvider {
  return {
    model: `ollama/${model}`,
    async embed(texts) {
      const json = (await postJson(`${baseUrl}/api/embed`, { model, input: texts })) as {
        embeddings: number[][];
      };
      return checkDimensions(json.embeddings, model);
    },
  };
}

export function mistralEmbeddings(apiKey: string, model: string): EmbeddingProvider {
  return {
    model: `mistral/${model}`,
    async embed(texts) {
      const json = (await postJson(
        "https://api.mistral.ai/v1/embeddings",
        { model, input: texts },
        { headers: { Authorization: `Bearer ${apiKey}` } },
      )) as { data: { index: number; embedding: number[] }[] };
      // Nach index sortieren, damit die Reihenfolge sicher zu den Eingaben passt.
      const vectors = [...json.data].sort((a, b) => a.index - b.index).map((d) => d.embedding);
      return checkDimensions(vectors, model);
    },
  };
}

/** Cloudflare Workers AI mit demselben Modell bge-m3 wie lokal: Die Suche verhält sich gleich (DECISIONS.md 050). */
export function cloudflareEmbeddings(accountId: string, apiToken: string, model: string): EmbeddingProvider {
  return {
    model: `cloudflare/${model.split("/").at(-1)}`,
    async embed(texts) {
      const json = (await postJson(
        `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
        { text: texts },
        { headers: { Authorization: `Bearer ${apiToken}` } },
      )) as { result: { data: number[][] } };
      return checkDimensions(json.result.data, model);
    },
  };
}

/** Wählt den Anbieter anhand von LLM_PROVIDER (Standard: ollama). */
export function getEmbeddingProvider(): EmbeddingProvider {
  if (getProviderName() === "groq") {
    return cloudflareEmbeddings(
      requireEnv("CLOUDFLARE_ACCOUNT_ID"),
      requireEnv("CLOUDFLARE_API_TOKEN"),
      process.env.CLOUDFLARE_EMBED_MODEL ?? "@cf/baai/bge-m3",
    );
  }
  if (getProviderName() === "mistral") {
    return mistralEmbeddings(requireEnv("MISTRAL_API_KEY"), process.env.MISTRAL_EMBED_MODEL ?? "mistral-embed");
  }
  return ollamaEmbeddings(
    process.env.OLLAMA_BASE_URL ?? "http://localhost:11434",
    process.env.OLLAMA_EMBED_MODEL ?? "bge-m3",
  );
}
