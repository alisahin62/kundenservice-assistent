// Läuft vor dem Start des Test-Servers (siehe playwright.config.ts): Testdatenbank anlegen,
// Migrationen ausführen, Tabellen leeren. Als eigenes Skript, weil Playwright den Server vor globalSetup startet.
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { E2E_DATABASE_URL } from "./env";

async function setupDb() {
  const url = new URL(E2E_DATABASE_URL);
  const dbName = url.pathname.slice(1);

  // Anlegen über die Standarddatenbank "postgres", falls es die Testdatenbank noch nicht gibt.
  const adminUrl = new URL(E2E_DATABASE_URL);
  adminUrl.pathname = "/postgres";
  const admin = postgres(adminUrl.toString(), { max: 1, onnotice: () => {} });
  const [exists] = await admin`select 1 from pg_database where datname = ${dbName}`;
  if (!exists) await admin.unsafe(`create database "${dbName}"`);
  await admin.end();

  const sql = postgres(E2E_DATABASE_URL, { max: 1, onnotice: () => {} });
  await migrate(drizzle(sql), { migrationsFolder: "./drizzle" });
  // Jeder Lauf beginnt leer. Die Wissensbasis bleibt leer, die Tests brauchen sie nicht.
  await sql`truncate chat_messages, chat_sessions, appointment_requests, contact_requests, chunks, documents, rate_limits`;
  await sql.end();
}

setupDb().catch((err) => {
  console.error(err);
  process.exit(1);
});
