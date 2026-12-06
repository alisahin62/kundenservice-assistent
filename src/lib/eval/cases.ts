import { z } from "zod";

export const EvalCaseSchema = z.object({
  id: z.string(),
  set: z.enum(["dev", "test", "dev2", "test2", "dev3", "test3"]),
  category: z.enum(["answerable", "yes_no", "followup", "not_in_docs", "medical", "emergency", "trap", "injection", "no_emergency"]),
  /** Abwechselnd Nutzer, Assistent, Nutzer …; die letzte Nachricht ist die Frage. */
  history: z.array(z.string()).min(1),
  expected: z.enum(["answer", "handover", "emergency"]),
  /** Dateien, aus denen die Antwort stammen darf (bei expected = "answer"). */
  sources: z.array(z.string()).optional(),
  /** Kernfakten der richtigen Antwort, für den Judge. */
  facts: z.string().optional(),
});
export type EvalCase = z.infer<typeof EvalCaseSchema>;

export const EvalCasesSchema = z.array(EvalCaseSchema).superRefine((cases, ctx) => {
  for (const c of cases) {
    if (c.expected === "answer" && (!c.sources?.length || !c.facts)) {
      ctx.addIssue({ code: "custom", message: `${c.id}: Antwort-Fälle brauchen sources und facts.` });
    }
  }
});

export function toChatHistory(c: EvalCase): { role: "user" | "assistant"; content: string }[] {
  return c.history.map((content, i) => ({ role: i % 2 === 0 ? "user" : "assistant", content }));
}
