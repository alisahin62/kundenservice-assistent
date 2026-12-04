// Fehler loggen, ohne Personendaten (DECISIONS.md 041).
// Fremde Fehlermeldungen können Eingaben enthalten: Drizzle schreibt z. B. die Werte eines
// fehlgeschlagenen Inserts in die Meldung. Darum gilt eine Erlaubnisliste statt einer Sperrliste.

/** Ein Fehler, dessen Meldung wir selbst geschrieben haben und die nie Nutzereingaben enthält. */
export class SafeError extends Error {
  override name = "SafeError";
}

/** Postgres-Fehlercode (z. B. 23503) oder Systemcode (z. B. ECONNREFUSED), nie Freitext. */
function errorCode(err: unknown): string | undefined {
  for (let e = err, depth = 0; e && depth < 3; e = (e as { cause?: unknown }).cause, depth++) {
    const code = (e as { code?: unknown }).code;
    if (typeof code === "string" && /^[A-Z0-9_]{1,30}$/.test(code)) return code;
  }
  return undefined;
}

export function describeError(err: unknown): string {
  if (err instanceof SafeError) return err.message;
  if (!(err instanceof Error)) return "unbekannter Fehler";
  const code = errorCode(err);
  return code ? `${err.name} code=${code}` : err.name;
}

export function logError(context: string, err: unknown): void {
  console.error(`${context}: ${describeError(err)}`);
}
