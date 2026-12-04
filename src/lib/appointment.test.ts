import { describe, expect, it } from "vitest";
import { buildFollowUp, checkDraft, isGrounded, mentionsAppointment, QUESTIONS } from "./appointment";

const complete = {
  name: "Erika Muster",
  kontakt: "040 123456",
  patientenstatus: "bestehend",
  versicherung: "gesetzlich",
  grund: "Impfung",
  wunschzeitraum: "nächste Woche vormittags",
};

describe("checkDraft", () => {
  it("akzeptiert einen vollständigen Entwurf", () => {
    expect(checkDraft(complete)).toEqual({ complete: true, draft: complete });
  });

  it("nennt fehlende Felder in fester Reihenfolge", () => {
    expect(checkDraft({ grund: "Impfung", name: "Erika Muster" })).toEqual({
      complete: false,
      missing: ["kontakt", "patientenstatus", "versicherung", "wunschzeitraum"],
    });
  });

  it("behandelt ungültige Werte wie fehlende", () => {
    const result = checkDraft({ ...complete, kontakt: "ruf mich an", grund: "Rückenschmerzen" });
    expect(result).toEqual({ complete: false, missing: ["kontakt", "grund"] });
  });

  it("verkraftet einen leeren oder kaputten Tool-Aufruf", () => {
    expect(checkDraft(undefined)).toMatchObject({ complete: false, missing: expect.arrayContaining(["name"]) });
    expect(checkDraft("kein Objekt")).toMatchObject({ complete: false });
  });

  it("lehnt einen zu langen Wunschzeitraum ab (dort sollen keine Beschwerden landen)", () => {
    expect(checkDraft({ ...complete, wunschzeitraum: "x".repeat(101) })).toMatchObject({
      missing: ["wunschzeitraum"],
    });
  });

  it("entfernt Leerzeichen am Rand", () => {
    const result = checkDraft({ ...complete, name: "  Erika Muster " });
    expect(result.complete && result.draft.name).toBe("Erika Muster");
  });
});

describe("buildFollowUp", () => {
  it("stellt bei einer fehlenden Angabe genau eine Frage", () => {
    expect(buildFollowUp(["versicherung"])).toBe(QUESTIONS.versicherung);
  });

  it("listet mehrere fehlende Angaben untereinander", () => {
    const text = buildFollowUp(["name", "kontakt"]);
    expect(text.split("\n")).toEqual([
      "Mir fehlen noch ein paar Angaben:",
      `• ${QUESTIONS.name}`,
      `• ${QUESTIONS.kontakt}`,
    ]);
  });
});

describe("mentionsAppointment", () => {
  it.each(["Ich möchte einen Termin", "Terminvereinbarung bitte", "Kann ich einen Impftermin bekommen?"])(
    "erkennt: %s",
    (text) => {
      expect(mentionsAppointment(text)).toBe(true);
    },
  );

  it("schlägt bei anderen Fragen nicht an", () => {
    expect(mentionsAppointment("Wann haben Sie geöffnet?")).toBe(false);
  });
});

describe("isGrounded", () => {
  const said = ["Max Meier, 0170 / 555 123", "lieber Freitagvormittag", "max@example.org"];

  it("findet Name, Telefonnummer und E-Mail im Text des Patienten", () => {
    expect(isGrounded("name", "max  meier", said)).toBe(true);
    expect(isGrounded("kontakt", "0170555123", said)).toBe(true);
    expect(isGrounded("kontakt", "MAX@example.org", said)).toBe(true);
  });

  it("verwirft Werte, die der Patient nicht geschrieben hat", () => {
    expect(isGrounded("name", "Max Mustermann", said)).toBe(false);
    expect(isGrounded("kontakt", "0170 999999", said)).toBe(false);
    expect(isGrounded("wunschzeitraum", "nächste Woche vormittags", said)).toBe(false);
  });

  it("akzeptiert einen Zeitraum aus Wörtern des Patienten", () => {
    expect(isGrounded("wunschzeitraum", "Freitag vormittag", said)).toBe(true);
  });

  it("verwirft Beschwerden im Wunschzeitraum, auch wenn der Patient sie geschrieben hat", () => {
    expect(isGrounded("wunschzeitraum", "Rückenschmerzen seit drei Tagen", ["Rückenschmerzen seit drei Tagen"])).toBe(
      false,
    );
  });

  it("verlangt für den Patientenstatus eine Aussage dazu", () => {
    expect(isGrounded("patientenstatus", "neu", ["Max Meier, 0170 555123"])).toBe(false);
    expect(isGrounded("patientenstatus", "neu", ["Termin wegen Schmerzen seit drei Tagen"])).toBe(false);
    expect(isGrounded("patientenstatus", "bestehend", ["bin seit Jahren bei Ihnen"])).toBe(true);
    expect(isGrounded("patientenstatus", "neu", ["war noch nie da"])).toBe(true);
  });

  it("prüft Versicherung und Grund nicht gegen den Text", () => {
    expect(isGrounded("versicherung", "gesetzlich", ["AOK"])).toBe(true);
  });
});
