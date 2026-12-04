import { describe, expect, it } from "vitest";
import { createToken, passwordMatches, SESSION_TTL_MS, verifyToken } from "./session";

const secret = "x".repeat(32);
const now = 1_800_000_000_000;

describe("Session-Token", () => {
  it("ist direkt nach dem Login gültig", () => {
    expect(verifyToken(createToken(secret, now), secret, now + 1000)).toBe(true);
  });

  it("läuft nach 8 Stunden ab", () => {
    expect(verifyToken(createToken(secret, now), secret, now + SESSION_TTL_MS)).toBe(false);
  });

  it("wird ungültig, wenn jemand die Ablaufzeit verlängert", () => {
    const [, signature] = createToken(secret, now).split(".");
    const forged = `${now + 10 * SESSION_TTL_MS}.${signature}`;
    expect(verifyToken(forged, secret, now + SESSION_TTL_MS)).toBe(false);
  });

  it("gilt nicht mit einem anderen Secret", () => {
    expect(verifyToken(createToken(secret, now), "y".repeat(32), now)).toBe(false);
  });

  it.each([undefined, "", "abc", "1.2.3", "."])("lehnt kaputte Tokens ab: %s", (token) => {
    expect(verifyToken(token, secret, now)).toBe(false);
  });

  it("verweigert ein zu kurzes Secret", () => {
    expect(() => createToken("kurz", now)).toThrow(/SESSION_SECRET/);
  });
});

describe("passwordMatches", () => {
  it("vergleicht exakt", () => {
    expect(passwordMatches("geheim", "geheim")).toBe(true);
    expect(passwordMatches("Geheim", "geheim")).toBe(false);
  });

  it("lässt bei leerem Passwort in .env niemanden rein", () => {
    expect(passwordMatches("", "")).toBe(false);
  });
});
