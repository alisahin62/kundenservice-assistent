import { afterEach, describe, expect, it, vi } from "vitest";
import { postJson, retryAfterMs } from "./http";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("retryAfterMs", () => {
  it("nimmt Retry-After in Sekunden, höchstens 20 s, sonst 5 s", () => {
    expect(retryAfterMs("2")).toBe(2_000);
    expect(retryAfterMs("0.5")).toBe(500);
    expect(retryAfterMs("120")).toBe(20_000);
    expect(retryAfterMs(null)).toBe(5_000);
    expect(retryAfterMs("bald")).toBe(5_000);
  });
});

describe("postJson", () => {
  it("wartet bei HTTP 429 und versucht es erneut", async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 429, headers: { "retry-after": "1" } }))
      .mockResolvedValueOnce(Response.json({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const result = postJson("https://api.example.org/x", {});
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("gibt nach drei erneuten Versuchen auf, ohne den Inhalt zu verraten", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(async () => new Response("", { status: 429, headers: { "retry-after": "1" } }));
    vi.stubGlobal("fetch", fetchMock);
    const result = postJson("https://api.example.org/x", { text: "geheim" });
    const check = expect(result).rejects.toThrow("api.example.org fehlgeschlagen: HTTP 429");
    await vi.advanceTimersByTimeAsync(3_000);
    await check;
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("versucht andere Fehler nicht erneut", async () => {
    const fetchMock = vi.fn(async () => new Response("", { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(postJson("https://api.example.org/x", {})).rejects.toThrow("HTTP 500");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
