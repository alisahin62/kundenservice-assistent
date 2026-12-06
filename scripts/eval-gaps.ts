// Misst die Schwelle für den Bericht über Wissenslücken (DECISIONS.md 051).
// 44 Übergabe-Fragen in 10 Themen plus 4 einzelne medizinische Fragen, eingebettet mit dem Embedding-Modell der App.
// Aufruf: npm run eval:gaps
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { getEmbeddingProvider } from "@/lib/llm/embeddings";
import { groupBySimilarity, pairScores } from "@/lib/gaps";

const ROOT = process.cwd();
const Questions = z.array(z.object({ text: z.string(), topic: z.string() }));
const THRESHOLDS = [0.5, 0.55, 0.6, 0.62, 0.63, 0.64, 0.66, 0.7, 0.75, 0.8];

async function main() {
  const questions = Questions.parse(JSON.parse(await readFile(path.join(ROOT, "eval/gap-questions.json"), "utf8")));
  const embedder = getEmbeddingProvider();
  const vectors = await embedder.embed(questions.map((q) => q.text));
  const labels = questions.map((q) => q.topic);
  const topics = new Set(labels).size;

  const rows: string[] = [];
  for (const threshold of THRESHOLDS) {
    const groups = groupBySimilarity(
      questions.map((q, i) => ({ vector: vectors[i], data: i })),
      threshold,
    );
    const predicted: number[] = [];
    groups.forEach((g, gi) => g.members.forEach((i) => (predicted[i] = gi)));
    const { precision, recall, f1 } = pairScores(predicted, labels);
    rows.push(`| ${threshold} | ${groups.length} | ${precision.toFixed(2)} | ${recall.toFixed(2)} | ${f1.toFixed(2)} |`);
  }

  const out = [
    "# Wissenslücken: Messung der Schwelle",
    "",
    `Modell: ${embedder.model}. ${questions.length} Fragen, ${topics} Themen (eval/gap-questions.json). Erzeugt mit \`npm run eval:gaps\`.`,
    "Precision: Anteil der Paare in einer Gruppe, die wirklich dasselbe Thema haben. Recall: Anteil der Paare eines Themas, die in einer Gruppe landen.",
    "",
    "| Schwelle | Gruppen | Precision | Recall | F1 |",
    "|---|---|---|---|---|",
    ...rows,
    "",
  ].join("\n");
  await writeFile(path.join(ROOT, "eval/GAP_RESULTS.md"), out);
  console.log(out);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
