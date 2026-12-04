// Eigene Datenbank für E2E-Tests, damit die Entwicklungsdaten unberührt bleiben.
export const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? "postgres://praxis:praxis@localhost:5432/praxis_e2e";

export const ADMIN_PASSWORD = "e2e-admin-passwort";
