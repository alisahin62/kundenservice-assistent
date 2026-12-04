import { afterEach, describe, expect, it, vi } from "vitest";
import { describeError, logError, SafeError } from "./log";

/** Nachbau eines Drizzle-Fehlers: Meldung mit Werten, Ursache mit Postgres-Code. */
function drizzleError() {
  const cause = Object.assign(new Error('insert or update violates foreign key constraint'), {
    name: "PostgresError",
    code: "23503",
  });
  const err = new Error(
    'Failed query: insert into "chat_messages" ...\nparams: 1234,user,Erika Muster hat Diabetes,faq',
    { cause },
  );
  err.name = "DrizzleQueryError";
  return err;
}

describe("describeError", () => {
  it("nennt bei fremden Fehlern nur Typ und Code, nie die Meldung", () => {
    const text = describeError(drizzleError());
    expect(text).toBe("DrizzleQueryError code=23503");
    expect(text).not.toContain("Erika");
  });

  it("findet Systemcodes in der Ursache", () => {
    const err = new TypeError("fetch failed", { cause: Object.assign(new Error("x"), { code: "ECONNREFUSED" }) });
    expect(describeError(err)).toBe("TypeError code=ECONNREFUSED");
  });

  it("übernimmt keinen Freitext als Code", () => {
    const err = Object.assign(new Error("geheim"), { code: "Erika Muster" });
    expect(describeError(err)).toBe("Error");
  });

  it("loggt eigene, sichere Meldungen vollständig", () => {
    expect(describeError(new SafeError("Anfrage an localhost:11434 fehlgeschlagen: HTTP 500"))).toBe(
      "Anfrage an localhost:11434 fehlgeschlagen: HTTP 500",
    );
  });

  it("verkraftet Werte, die kein Error sind", () => {
    expect(describeError("Erika Muster")).toBe("unbekannter Fehler");
  });
});

describe("logError", () => {
  afterEach(() => vi.restoreAllMocks());

  it("schreibt nur Kontext und Beschreibung ins Log", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logError("contact error", drizzleError());
    expect(spy).toHaveBeenCalledWith("contact error: DrizzleQueryError code=23503");
  });
});
