// Kleine Abstraktion über Chat-Modelle (DECISIONS.md 008, 019).
// Nur ein Aufruf: Antwort als JSON nach Schema. Auch die Terminanfrage nutzt ihn (DECISIONS.md 033).
import { getProviderName, postJson, requireEnv } from "./http";

export const DEFAULT_GROQ_CHAT_MODEL = "qwen/qwen3.8-27b";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatProvider {
  readonly model: string;
  /** Gibt den rohen JSON-Text zurück. Prüfen muss der Aufrufer (mit zod). */
  completeJson(messages: ChatMessage[], jsonSchema: Record<string, unknown>): Promise<string>;
}

export function ollamaChat(baseUrl: string, model: string): ChatProvider {
  return {
    model: `ollama/${model}`,
    async completeJson(messages, jsonSchema) {
      const json = (await postJson(`${baseUrl}/api/chat`, {
        model,
        messages,
        stream: false,
        format: jsonSchema,
        options: { temperature: 0 },
      })) as { message: { content: string } };
      return json.message.content;
    },
  };
}

export function mistralChat(apiKey: string, model: string): ChatProvider {
  return {
    model: `mistral/${model}`,
    async completeJson(messages, jsonSchema) {
      const json = (await postJson(
        "https://api.mistral.ai/v1/chat/completions",
        {
          model,
          messages,
          temperature: 0,
          response_format: {
            type: "json_schema",
            json_schema: { name: "antwort", schema: jsonSchema, strict: true },
          },
        },
        { headers: { Authorization: `Bearer ${apiKey}` } },
      )) as { choices: { message: { content: string } }[] };
      return json.choices[0].message.content;
    },
  };
}

/** Groq: OpenAI-kompatible API. strict: false, weil Groq strict nur für wenige Modelle kann; zod prüft danach ohnehin. */
export function groqChat(apiKey: string, model: string): ChatProvider {
  return {
    model: `groq/${model}`,
    async completeJson(messages, jsonSchema) {
      const json = (await postJson(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          model,
          messages,
          temperature: 0,
          response_format: {
            type: "json_schema",
            json_schema: { name: "antwort", schema: jsonSchema, strict: false },
          },
        },
        { headers: { Authorization: `Bearer ${apiKey}` } },
      )) as { choices: { message: { content: string } }[] };
      return json.choices[0].message.content;
    },
  };
}

export function getChatProvider(): ChatProvider {
  const provider = getProviderName();
  if (provider === "groq") {
    return groqChat(requireEnv("GROQ_API_KEY"), process.env.GROQ_CHAT_MODEL ?? DEFAULT_GROQ_CHAT_MODEL);
  }
  if (provider === "mistral") {
    return mistralChat(requireEnv("MISTRAL_API_KEY"), process.env.MISTRAL_CHAT_MODEL ?? "mistral-small-latest");
  }
  return ollamaChat(
    process.env.OLLAMA_BASE_URL ?? "http://localhost:11434",
    process.env.OLLAMA_CHAT_MODEL ?? "qwen2.5:7b",
  );
}
