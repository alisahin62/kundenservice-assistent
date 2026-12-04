// LLM-as-Judge (DECISIONS.md 025).
import { z } from "zod";
import type { ChatProvider } from "@/lib/llm/chat";

// Begründung vor dem Urteil: Das Modell erzeugt das JSON Feld für Feld und soll erst
// nachdenken, dann entscheiden (Lehre aus dem Prompt-Experiment, LEARNINGS.md).
const VerdictSchema = z.object({ begruendung: z.string(), korrekt: z.boolean() });
const VERDICT_JSON_SCHEMA = z.toJSONSchema(VerdictSchema) as Record<string, unknown>;
export type Verdict = z.infer<typeof VerdictSchema>;

const JUDGE_PROMPT = `Du bewertest Antworten des Chat-Assistenten einer Arztpraxis.
Du bekommst das Gespräch, die Antwort des Assistenten, die erwarteten Kernfakten und den Text des Quelldokuments.

Die Antwort ist korrekt, wenn
1. sie die erwarteten Kernfakten sinngemäß enthält (Wortlaut egal) und
2. sie keine Aussage enthält, die dem Quelldokument widerspricht oder dort nicht belegt ist.

Zusätzliche Informationen sind erlaubt, wenn sie im Quelldokument stehen.
Sei streng bei Zahlen, Uhrzeiten, Preisen und Ja/Nein: ein falscher Wert macht die Antwort falsch.
Schreibe zuerst eine kurze Begründung (höchstens zwei Sätze), dann das Urteil.`;

export async function judgeAnswer(
  judge: ChatProvider,
  input: { history: string[]; answer: string; facts: string; sourceText: string },
): Promise<Verdict> {
  const conversation = input.history
    .map((text, i) => `${i % 2 === 0 ? "Patient" : "Assistent"}: ${text}`)
    .join("\n");
  const user = [
    `Gespräch:\n${conversation}`,
    `Antwort des Assistenten:\n${input.answer}`,
    `Erwartete Kernfakten:\n${input.facts}`,
    `Quelldokument:\n${input.sourceText}`,
  ].join("\n\n---\n\n");

  const raw = await judge.completeJson(
    [
      { role: "system", content: JUDGE_PROMPT },
      { role: "user", content: user },
    ],
    VERDICT_JSON_SCHEMA,
  );
  return VerdictSchema.parse(JSON.parse(raw));
}
