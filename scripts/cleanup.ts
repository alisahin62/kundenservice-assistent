// Löscht einmal von Hand alles, was älter als RETENTION_DAYS ist (DECISIONS.md 040).
// Aufruf: npm run cleanup
import { getSql } from "@/db";
import { logError } from "@/lib/log";
import { deleteExpired, retentionDays } from "@/lib/retention";

deleteExpired()
  .then((d) =>
    console.log(
      `Frist ${retentionDays()} Tage. Gelöscht: ${d.chats} Chats, ${d.contacts} Kontaktanfragen, ${d.appointments} Terminanfragen, ${d.rateLimits} Zähler der Anfragegrenze.`,
    ),
  )
  .catch((err) => {
    logError("cleanup error", err);
    process.exitCode = 1;
  })
  .finally(() => getSql().end());
