import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { SafeError } from "@/lib/log";

// Der Client wird erst beim ersten Zugriff erzeugt, nicht beim Import:
// `next build` lädt jedes Modul, und im Docker-Build gibt es keine DATABASE_URL.
// In der Entwicklung lädt Next.js Module neu, deshalb liegt der Client global.
const globalForDb = globalThis as unknown as { sql?: postgres.Sql };

export function getSql(): postgres.Sql {
  if (!globalForDb.sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new SafeError("DATABASE_URL ist nicht gesetzt (siehe .env.example).");
    globalForDb.sql = postgres(url, { max: 10 });
  }
  return globalForDb.sql;
}

export function getDb() {
  return drizzle(getSql(), { schema });
}
