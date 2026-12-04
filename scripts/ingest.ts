// Liest alle Markdown-Dateien aus knowledge/ in die Datenbank ein.
// Aufruf: npm run ingest
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { getSql } from "@/db";
import { getEmbeddingProvider } from "@/lib/llm/embeddings";
import { ingestDocument } from "@/lib/rag/ingest";

const KNOWLEDGE_DIR = path.join(process.cwd(), "knowledge");

async function main() {
  const embedder = getEmbeddingProvider();
  const files = (await readdir(KNOWLEDGE_DIR)).filter((f) => f.endsWith(".md")).sort();
  console.log(`Embedding-Modell: ${embedder.model}, ${files.length} Dokumente`);

  let total = 0;
  for (const file of files) {
    const markdown = await readFile(path.join(KNOWLEDGE_DIR, file), "utf8");
    const started = Date.now();
    const result = await ingestDocument(file, markdown, embedder);
    total += result.chunkCount;
    console.log(`  ${file}: ${result.chunkCount} Chunks (${Date.now() - started} ms)`);
  }
  console.log(`Fertig: ${total} Chunks.`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => getSql().end());
