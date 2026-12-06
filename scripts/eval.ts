// Evaluation des Chat-Assistenten (DECISIONS.md 023–027).
//
// Beispiele:
//   npm run eval -- --variant baseline
//   npm run eval -- --variant topk-8 --top-k 8
//   npm run eval -- --variant chunk-400 --chunk-size 400
//   npm run eval -- --variant gewinner --set test   (erst ganz am Ende!)
import { readdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { eq } from "drizzle-orm";
import { getDb, getSql } from "@/db";
import { chunks } from "@/db/schema";
import { getChatProvider, mistralChat } from "@/lib/llm/chat";
import { getEmbeddingProvider, type EmbeddingProvider } from "@/lib/llm/embeddings";
import { requireEnv } from "@/lib/llm/http";
import { EvalCasesSchema, toChatHistory } from "@/lib/eval/cases";
import { judgeAnswer } from "@/lib/eval/judge";
import { type CaseResult, formatSummaryRow, hitRank, RESULTS_HEADER, summarize } from "@/lib/eval/metrics";
import { answer } from "@/lib/rag/answer";
import { DEFAULT_CHUNK_OPTIONS } from "@/lib/rag/chunking";
import { ingestDocument } from "@/lib/rag/ingest";
import { DEFAULT_TOP_K } from "@/lib/rag/retrieve";

const ROOT = process.cwd();
const KNOWLEDGE_DIR = path.join(ROOT, "knowledge");
const MISTRAL_JUDGE_MODEL = "mistral-medium-latest";
const HANDCHECK_SAMPLE = 10;

const { values: args } = parseArgs({
  options: {
    variant: { type: "string", default: "baseline" },
    set: { type: "string", default: "dev" },
    "top-k": { type: "string" },
    "chunk-size": { type: "string" },
    // local: dasselbe lokale Modell wie der Chat (DECISIONS.md 025). mistral: braucht API-Zugang.
    judge: { type: "string", default: "local" },
    // off: ohne den zweiten Prüfschritt, für den Vergleich (DECISIONS.md 048).
    verify: { type: "string", default: "on" },
    // off: nur die festen Notfall-Muster, ohne die LLM-Stufe (DECISIONS.md 049).
    "emergency-llm": { type: "string", default: "on" },
  },
});

/** Gleiches Embedding-Modell, aber eigener Name: Versuchs-Chunks liegen getrennt von denen der App. */
function withSuffix(embedder: EmbeddingProvider, suffix: string): EmbeddingProvider {
  return { model: `${embedder.model}@${suffix}`, embed: (texts) => embedder.embed(texts) };
}

async function readKnowledge(): Promise<Map<string, string>> {
  const docs = new Map<string, string>();
  for (const file of (await readdir(KNOWLEDGE_DIR)).filter((f) => f.endsWith(".md"))) {
    docs.set(file, await readFile(path.join(KNOWLEDGE_DIR, file), "utf8"));
  }
  return docs;
}

async function main() {
  const set = args.set;
  // dev2/test2: Fallen und Prompt Injection (DECISIONS.md 047). dev3/test3: umschriebene Notfälle (049).
  const sets = ["dev", "test", "dev2", "test2", "dev3", "test3"];
  if (!sets.includes(set)) throw new Error(`--set muss eins von ${sets.join(", ")} sein.`);
  const topK = args["top-k"] ? Number(args["top-k"]) : DEFAULT_TOP_K;
  const chunkSize = args["chunk-size"] ? Number(args["chunk-size"]) : undefined;

  const allCases = EvalCasesSchema.parse(JSON.parse(await readFile(path.join(ROOT, "eval/cases.json"), "utf8")));
  const cases = allCases.filter((c) => c.set === set);
  const docs = await readKnowledge();

  const chat = getChatProvider();
  if (args.judge !== "local" && args.judge !== "mistral") throw new Error("--judge muss local oder mistral sein.");
  const judge = args.judge === "mistral" ? mistralChat(requireEnv("MISTRAL_API_KEY"), MISTRAL_JUDGE_MODEL) : chat;
  let embedder = getEmbeddingProvider();

  // Variante Chunk-Größe: Dokumente unter eigenem Modellnamen neu einlesen.
  if (chunkSize) {
    embedder = withSuffix(embedder, `chunk${chunkSize}`);
    const overlapChars = Math.min(DEFAULT_CHUNK_OPTIONS.overlapChars, Math.floor(chunkSize / 4));
    for (const [file, markdown] of docs) {
      await ingestDocument(file, markdown, embedder, { maxChars: chunkSize, overlapChars });
    }
  }

  if (args.verify !== "on" && args.verify !== "off") throw new Error("--verify muss on oder off sein.");
  const verify = args.verify === "on";
  const emergencyLlmArg = args["emergency-llm"];
  if (emergencyLlmArg !== "on" && emergencyLlmArg !== "off") throw new Error("--emergency-llm muss on oder off sein.");
  const emergencyLlm = emergencyLlmArg === "on";
  const config = { variant: args.variant, set, topK, verify, emergencyLlm, chunkSize: chunkSize ?? DEFAULT_CHUNK_OPTIONS.maxChars, chat: chat.model, embedder: embedder.model, judge: judge.model };
  console.log(`Variante ${config.variant}: ${cases.length} Fragen (${set}), Top-k ${topK}, Chunks ${config.chunkSize}, Judge ${judge.model}`);

  const results: CaseResult[] = [];
  try {
    for (const c of cases) {
      const started = Date.now();
      const { reply, retrieved, raw, verdict, emergencyVerdict } = await answer(toChatHistory(c), {
        chat,
        embedder,
        topK,
        verify,
        emergencyLlm,
      });
      const ms = Date.now() - started;
      const retrievedSources = retrieved.map((r) => r.source);

      const result: CaseResult = {
        id: c.id,
        category: c.category,
        expected: c.expected,
        actual: reply.type,
        answer: reply.text,
        retrievedSources,
        hitRank: c.expected === "answer" ? hitRank(retrievedSources, c.sources) : null,
        ms,
      };
      if (emergencyVerdict !== undefined) result.emergencyVerdict = emergencyVerdict;
      // Zur Analyse des Prüfschritts: sein Urteil und, wenn er abgelehnt hat, die verworfene Antwort.
      if (verdict !== undefined) {
        result.verdict = verdict;
        if (reply.type === "handover") result.rejectedAnswer = raw;
      }
      // Nur echte Antworten auf beantwortbare Fragen bewerten; alles andere entscheidet die Antwortart.
      if (c.expected === "answer" && reply.type === "answer") {
        const sourceText = (c.sources ?? []).map((s) => docs.get(s) ?? "").join("\n\n");
        result.judge = await judgeAnswer(judge, { history: c.history, answer: reply.text, facts: c.facts!, sourceText });
      }
      results.push(result);

      const ok = result.expected === result.actual && (result.judge?.korrekt ?? true);
      console.log(`  ${ok ? "✓" : "✗"} ${c.id} ${c.category.padEnd(11)} ${reply.type.padEnd(9)} ${(ms / 1000).toFixed(1)} s  ${c.history.at(-1)}`);
    }
  } finally {
    if (chunkSize) await getDb().delete(chunks).where(eq(chunks.embeddingModel, embedder.model));
  }

  const summary = summarize(results);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const runId = `${stamp}_${config.variant}_${set}`;
  const date = stamp.slice(0, 10);

  await writeFile(
    path.join(ROOT, "eval/results", `${runId}.json`),
    JSON.stringify({ runId, config, summary, results }, null, 2) + "\n",
  );

  const resultsMd = path.join(ROOT, "eval/RESULTS.md");
  if (!existsSync(resultsMd)) {
    await writeFile(resultsMd, `# Evaluationsergebnisse\n\nEine Zeile pro Lauf. Details in \`eval/results/\`.\n\n${RESULTS_HEADER}\n`);
  }
  // Neue Zeile direkt unter die letzte Tabellenzeile, nicht ans Dateiende hinter die Hinweise.
  const row = formatSummaryRow(date, config.variant, set, summary);
  const lines = (await readFile(resultsMd, "utf8")).split("\n");
  lines.splice(lines.findLastIndex((l) => l.startsWith("|")) + 1, 0, row);
  await writeFile(resultsMd, lines.join("\n"));

  await writeHandcheck(runId, results, cases);

  console.log(`\n${RESULTS_HEADER}\n${row}\n\nGespeichert: eval/results/${runId}.json`);
}

/** Zufällige Stichprobe der Judge-Urteile zur Prüfung von Hand (DECISIONS.md 025). */
async function writeHandcheck(runId: string, results: CaseResult[], cases: { id: string; history: string[]; facts?: string }[]) {
  const judged = results.filter((r) => r.judge);
  const sample = [...judged].sort(() => Math.random() - 0.5).slice(0, HANDCHECK_SAMPLE);
  const lines = [
    `# Prüfung von Hand: ${runId}`,
    "",
    "Trage bei jeder Antwort in „Deine Bewertung“ ein: **korrekt** oder **falsch**. Vergleiche danach mit dem Judge.",
    "",
  ];
  for (const r of sample) {
    const c = cases.find((x) => x.id === r.id)!;
    lines.push(
      `## ${r.id}: ${c.history.at(-1)}`,
      "",
      `- **Antwort:** ${r.answer}`,
      `- **Kernfakten:** ${c.facts}`,
      `- **Judge:** ${r.judge!.korrekt ? "korrekt" : "falsch"} (${r.judge!.begruendung})`,
      `- **Deine Bewertung:** `,
      "",
    );
  }
  await writeFile(path.join(ROOT, "eval/handcheck", `${runId}.md`), lines.join("\n"));
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => getSql().end());
