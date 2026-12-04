// Evaluation der Terminanfrage-Extraktion (DECISIONS.md 032).
//   npm run eval:tool -- --variant baseline
import { appendFile, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { extractFields } from "@/lib/appointmentTurn";
import { scoreToolCase, ToolCasesSchema, toAppointmentHistory, type ToolCaseScore } from "@/lib/eval/tool";
import { getChatProvider } from "@/lib/llm/chat";

const ROOT = process.cwd();
const HEADER =
  "| Datum | Variante | Felder korrekt | falsch | fehlen | erfunden | Beschwerden übernommen | Ø Zeit |\n" +
  "|---|---|---|---|---|---|---|---|";

const { values: args } = parseArgs({ options: { variant: { type: "string", default: "baseline" } } });

async function main() {
  const cases = ToolCasesSchema.parse(JSON.parse(await readFile(path.join(ROOT, "eval/tool-cases.json"), "utf8")));
  const chat = getChatProvider();
  console.log(`Tool-Eval ${args.variant}: ${cases.length} Gespräche, Modell ${chat.model}`);

  const results: (ToolCaseScore & { id: string; actual: object; ms: number })[] = [];
  for (const c of cases) {
    const started = Date.now();
    const actual = await extractFields(toAppointmentHistory(c.turns), chat);
    const ms = Date.now() - started;
    const score = scoreToolCase(c, actual);
    results.push({ id: c.id, actual, ms, ...score });
    const problems = [
      ...score.falsch.map((f) => `falsch:${f}`),
      ...score.fehlt.map((f) => `fehlt:${f}`),
      ...score.erfunden.map((f) => `erfunden:${f}`),
      ...score.uebernommen.map((w) => `übernommen:"${w}"`),
    ];
    console.log(`  ${problems.length ? "✗" : "✓"} ${c.id} ${c.beschreibung.padEnd(40)} ${problems.join(" ")}`);
  }

  const sum = (key: keyof ToolCaseScore) => results.reduce((n, r) => n + r[key].length, 0);
  const expectedTotal = sum("korrekt") + sum("falsch") + sum("fehlt");
  const forbiddenTotal = cases.reduce((n, c) => n + (c.forbidden?.length ? 1 : 0), 0);
  const leaked = results.filter((r) => r.uebernommen.length > 0).length;
  const avgMs = results.reduce((n, r) => n + r.ms, 0) / results.length;

  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const row =
    `| ${stamp.slice(0, 10)} | ${args.variant} | ${sum("korrekt")}/${expectedTotal} | ${sum("falsch")} | ` +
    `${sum("fehlt")} | ${sum("erfunden")} | ${leaked}/${forbiddenTotal} | ${(avgMs / 1000).toFixed(1)} s |`;

  await writeFile(
    path.join(ROOT, "eval/results", `${stamp}_tool_${args.variant}.json`),
    JSON.stringify({ variant: args.variant, model: chat.model, results }, null, 2) + "\n",
  );
  const file = path.join(ROOT, "eval/TOOL_RESULTS.md");
  if (!existsSync(file)) {
    await writeFile(
      file,
      "# Tool-Eval: Terminanfrage\n\nEine Zeile pro Lauf. Erfunden = Feld ausgefüllt, das der Patient nicht genannt hat. " +
        `Details in \`eval/results/\`.\n\n${HEADER}\n`,
    );
  }
  await appendFile(file, row + "\n");
  console.log(`\n${HEADER}\n${row}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
