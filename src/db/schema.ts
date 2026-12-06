import {
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  vector,
} from "drizzle-orm/pg-core";

// bge-m3 (lokal) und mistral-embed (Cloud) liefern beide 1024 Dimensionen.
export const EMBEDDING_DIMENSIONS = 1024;

/** Ein Dokument der Wissensbasis, z. B. "Sprechzeiten". */
export const documents = pgTable("documents", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  // Dateiname, z. B. "sprechzeiten.md". Wird als Quelle im Chat angezeigt.
  source: text("source").notNull().unique(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Ein Textabschnitt eines Dokuments mit seinem Embedding. */
export const chunks = pgTable(
  "chunks",
  {
    id: serial("id").primaryKey(),
    documentId: integer("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    chunkIndex: integer("chunk_index").notNull(),
    content: text("content").notNull(),
    embedding: vector("embedding", { dimensions: EMBEDDING_DIMENSIONS }).notNull(),
    // Vektoren verschiedener Modelle sind nicht vergleichbar: die Suche filtert hiernach.
    embeddingModel: text("embedding_model").notNull(),
  },
  (t) => [
    uniqueIndex("chunks_document_model_index_unique").on(
      t.documentId,
      t.embeddingModel,
      t.chunkIndex,
    ),
    // HNSW: approximative Nächste-Nachbarn-Suche über Kosinus-Distanz.
    index("chunks_embedding_hnsw").using("hnsw", t.embedding.op("vector_cosine_ops")),
  ],
);

/** Anfrage über das Kontaktformular, wenn der Assistent nicht helfen kann (DECISIONS.md 022). */
export const contactRequests = pgTable("contact_requests", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  // Telefonnummer oder E-Mail-Adresse, wie vom Nutzer angegeben.
  contact: text("contact").notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Bestätigte Terminanfrage aus dem Chat (DECISIONS.md 004, 029–031). Bewusst ohne Freitext zu Beschwerden. */
export const appointmentRequests = pgTable("appointment_requests", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  contact: text("contact").notNull(),
  patientStatus: text("patient_status", { enum: ["neu", "bestehend"] }).notNull(),
  insurance: text("insurance", { enum: ["gesetzlich", "privat"] }).notNull(),
  reason: text("reason", { enum: ["Vorsorge", "Impfung", "Rezept", "Akut", "Sonstiges"] }).notNull(),
  preferredTime: text("preferred_time").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Ein Gespräch im Widget. Die ID erzeugt der Browser zufällig, sie hängt an keiner Person (DECISIONS.md 035). */
export const chatSessions = pgTable("chat_sessions", {
  id: uuid("id").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }).notNull().defaultNow(),
});

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: serial("id").primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => chatSessions.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["user", "assistant"] }).notNull(),
    content: text("content").notNull(),
    /** Nur bei Antworten: answer, handover, emergency, appointment_question, appointment_draft. */
    replyType: text("reply_type"),
    mode: text("mode", { enum: ["faq", "appointment"] }).notNull(),
    /** Nur bei Antworten mit Quellen: die zitierten Abschnitte. */
    sources: jsonb("sources").$type<string[]>(),
    /** Nur bei Übergaben: keine_antwort (Modell fand nichts) oder pruefung (Prüfschritt hat abgefangen), DECISIONS.md 051. */
    handoverReason: text("handover_reason", { enum: ["keine_antwort", "pruefung"] }),
    /** Bewertung des Patienten zu dieser Antwort (DECISIONS.md 051). Wird mit dem Chat gelöscht. */
    feedback: text("feedback", { enum: ["up", "down"] }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("chat_messages_session_idx").on(t.sessionId)],
);

/**
 * Zähler für die Grenze pro IP-Adresse (DECISIONS.md 052). key ist ein HMAC der IP, nie die IP selbst.
 * Ein Eintrag pro Adresse und Stunde. Der Aufräumjob löscht Einträge nach einem Tag.
 */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(1),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })],
);
