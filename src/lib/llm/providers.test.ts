import { afterEach, describe, expect, it, vi } from "vitest";
import { EMBEDDING_DIMENSIONS } from "@/db/schema";
import { groqChat } from "./chat";
import { cloudflareEmbeddings } from "./embeddings";

function mockFetch(body: unknown) {
  const fetchMock = vi.fn(async () => Response.json(body));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
const sent = (fetchMock: ReturnType<typeof mockFetch>) => {
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  return { url, headers: init.headers as Record<string, string>, body: JSON.parse(init.body as string) };
};

afterEach(() => vi.unstubAllGlobals());

describe("groqChat", () => {
  it("schickt das Schema als json_schema und gibt den JSON-Text zurück", async () => {
    const fetchMock = mockFetch({ choices: [{ message: { content: '{"ok":true}' } }] });
    const chat = groqChat("key-123", "modell-x");
    const out = await chat.completeJson([{ role: "user", content: "Hallo" }], { type: "object" });
    expect(out).toBe('{"ok":true}');
    const { url, headers, body } = sent(fetchMock);
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(headers.Authorization).toBe("Bearer key-123");
    expect(body).toMatchObject({
      model: "modell-x",
      temperature: 0,
      response_format: { type: "json_schema", json_schema: { schema: { type: "object" }, strict: false } },
    });
    expect(chat.model).toBe("groq/modell-x");
  });
});

describe("cloudflareEmbeddings", () => {
  it("ruft bge-m3 für das Konto auf und prüft die Dimensionen", async () => {
    const vector = Array(EMBEDDING_DIMENSIONS).fill(0.1);
    const fetchMock = mockFetch({ success: true, result: { shape: [2, EMBEDDING_DIMENSIONS], data: [vector, vector] } });
    const embedder = cloudflareEmbeddings("acc-1", "tok-1", "@cf/baai/bge-m3");
    expect(await embedder.embed(["a", "b"])).toHaveLength(2);
    const { url, headers, body } = sent(fetchMock);
    expect(url).toBe("https://api.cloudflare.com/client/v4/accounts/acc-1/ai/run/@cf/baai/bge-m3");
    expect(headers.Authorization).toBe("Bearer tok-1");
    expect(body).toEqual({ text: ["a", "b"] });
    expect(embedder.model).toBe("cloudflare/bge-m3");
  });

  it("bricht ab, wenn die Dimensionen nicht passen", async () => {
    mockFetch({ success: true, result: { data: [[0.1, 0.2]] } });
    await expect(cloudflareEmbeddings("a", "t", "@cf/baai/bge-m3").embed(["x"])).rejects.toThrow("Dimensionen");
  });
});
