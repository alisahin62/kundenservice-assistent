import { describe, expect, it } from "vitest";
import { isCronAuthorized } from "./cronAuth";

describe("isCronAuthorized", () => {
  it("lässt nur das richtige Bearer-Token durch", () => {
    expect(isCronAuthorized("Bearer geheim-123", "geheim-123")).toBe(true);
    expect(isCronAuthorized("Bearer falsch", "geheim-123")).toBe(false);
    expect(isCronAuthorized("geheim-123", "geheim-123")).toBe(false);
    expect(isCronAuthorized(null, "geheim-123")).toBe(false);
  });

  it("sperrt die Route, wenn kein Secret gesetzt ist", () => {
    expect(isCronAuthorized("Bearer ", "")).toBe(false);
    expect(isCronAuthorized("Bearer undefined", undefined)).toBe(false);
  });
});
