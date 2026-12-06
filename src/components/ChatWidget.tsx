"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CHANGE_TEXT, LABELS, START_TEXT, type AppointmentDraft, type DraftField } from "@/lib/appointment";
import type { AppointmentReply } from "@/lib/appointmentTurn";
import type { ChatReply } from "@/lib/rag/answer";

/** Feste Texte des Widgets selbst, z. B. beim Start oder Abbruch des Terminmodus. */
type InfoReply = { type: "info"; text: string };
type AssistantReply = (ChatReply & { offerAppointment?: boolean; messageId?: number }) | AppointmentReply | InfoReply;

type Entry =
  | { role: "user"; text: string }
  // sessionId: für 👍/👎 nötig, hier gemerkt, weil Refs beim Rendern nicht gelesen werden dürfen.
  | { role: "assistant"; reply: AssistantReply; sessionId?: string }
  | { role: "error"; text: string };

type Mode = "faq" | "appointment";

const SAVED_TEXT =
  "Vielen Dank, Ihre Terminanfrage ist bei uns eingegangen. Wir melden uns in der Regel innerhalb von " +
  "zwei Werktagen. Die Anfrage ist noch kein bestätigter Termin.";
const CANCEL_TEXT = "Die Terminanfrage wurde abgebrochen. Sie können mir gerne weitere Fragen stellen.";

const GREETING =
  "Guten Tag! Ich beantworte Fragen zur Organisation der Praxis, z. B. zu Sprechzeiten, Rezepten oder Kosten. " +
  "Medizinische Fragen kann ich nicht beantworten.";

/** Verlauf für die API: nur echte Nachrichten, keine Fehler. */
type ApiMessage = { role: "user" | "assistant"; content: string };

function toApiMessages(entries: Entry[]): ApiMessage[] {
  return entries.flatMap<ApiMessage>((e) => {
    if (e.role === "user") return [{ role: "user", content: e.text }];
    if (e.role === "assistant") return [{ role: "assistant", content: e.reply.text }];
    return [];
  });
}

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<Mode>("faq");
  // Index des ersten Eintrags im Terminmodus: Nur ab hier geht der Verlauf an die API.
  const [modeStart, setModeStart] = useState(0);
  // Zufällige ID pro Gespräch, damit die Praxis Verläufe zusammenhängend sieht (DECISIONS.md 035).
  // Erst beim ersten Senden erzeugt: Beim Vorrendern auf dem Server darf kein Zufallswert entstehen.
  const sessionId = useRef<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [entries, loading]);

  const say = (reply: AssistantReply) => setEntries((prev) => [...prev, { role: "assistant", reply }]);

  function startAppointment() {
    setModeStart(entries.length);
    setMode("appointment");
    say({ type: "info", text: START_TEXT });
    inputRef.current?.focus();
  }

  function endAppointment(text: string) {
    setMode("faq");
    say({ type: "info", text });
    inputRef.current?.focus();
  }

  async function confirmAppointment(draft: AppointmentDraft) {
    setLoading(true);
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      if (res.ok) endAppointment(SAVED_TEXT);
      else setEntries((prev) => [...prev, { role: "error", text: "Speichern fehlgeschlagen. Bitte rufen Sie uns an: 040 66969 120." }]);
    } catch {
      setEntries((prev) => [...prev, { role: "error", text: "Keine Verbindung. Bitte versuchen Sie es erneut." }]);
    } finally {
      setLoading(false);
    }
  }

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    const next: Entry[] = [...entries, { role: "user", text }];
    setEntries(next);
    setInput("");
    setLoading(true);
    sessionId.current ??= crypto.randomUUID();
    const messages =
      mode === "appointment" ? toApiMessages(next.slice(modeStart)).slice(-12) : toApiMessages(next).slice(-6);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages, mode, sessionId: sessionId.current }),
      });
      const json = await res.json();
      setEntries((prev) => [
        ...prev,
        res.ok ? { role: "assistant", reply: json as AssistantReply, sessionId: sessionId.current ?? undefined } : { role: "error", text: json.error ?? "Fehler." },
      ]);
    } catch {
      setEntries((prev) => [...prev, { role: "error", text: "Keine Verbindung. Bitte versuchen Sie es erneut." }]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={false}
        className="fixed right-5 bottom-5 rounded-full bg-brand-700 px-5 py-3 font-medium text-white shadow-lg hover:bg-brand-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
      >
        Fragen? Zum Chat-Assistenten
      </button>
    );
  }

  return (
    <section
      aria-label="Chat-Assistent"
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      className="fixed right-5 bottom-5 flex h-[min(640px,calc(100vh-2.5rem))] w-[min(400px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-xl border border-brand-100 bg-white shadow-2xl"
    >
      <header className="flex items-start justify-between gap-3 bg-brand-700 px-4 py-3 text-white">
        <div>
          <h2 className="font-semibold">Chat-Assistent</h2>
          <p className="text-xs text-brand-100">Automatische Antworten aus den Praxisinformationen</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Chat schließen"
          aria-expanded={true}
          className="rounded px-2 text-xl leading-none hover:bg-brand-900"
        >
          ×
        </button>
      </header>

      <p className="border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-900">
        Im Notfall sofort <strong>112</strong> anrufen. Außerhalb der Sprechzeiten: <strong>116117</strong>.
      </p>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-sm" aria-live="polite">
        <p className="rounded-lg bg-brand-50 px-3 py-2">{GREETING}</p>
        {entries.map((e, i) => (
          <Message
            key={i}
            entry={e}
            // Nur die letzte Nachricht ist bedienbar, sonst bestätigt man einen veralteten Entwurf.
            active={i === entries.length - 1 && !loading}
            mode={mode}
            onHandover={() => setOpen(false)}
            onStartAppointment={startAppointment}
            onConfirm={confirmAppointment}
            onChange={() => {
              say({ type: "info", text: CHANGE_TEXT });
              inputRef.current?.focus();
            }}
            onCancel={() => endAppointment(CANCEL_TEXT)}
          />
        ))}
        {loading && (
          <p className="text-slate-500">
            {mode === "appointment" ? "Ich prüfe Ihre Angaben …" : "Der Assistent sucht eine Antwort …"}
          </p>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className="border-t border-brand-100 p-3"
      >
        <div className="mb-2 flex justify-end">
          {mode === "faq" ? (
            <button type="button" onClick={startAppointment} disabled={loading} className={SMALL_BUTTON}>
              Termin anfragen
            </button>
          ) : (
            <button
              type="button"
              onClick={() => endAppointment(CANCEL_TEXT)}
              disabled={loading}
              className={SMALL_BUTTON}
            >
              Terminanfrage abbrechen
            </button>
          )}
        </div>
        <label htmlFor="chat-input" className="sr-only">
          {mode === "appointment" ? "Ihre Angaben zur Terminanfrage" : "Ihre Frage"}
        </label>
        <div className="flex gap-2">
          <textarea
            id="chat-input"
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            rows={2}
            maxLength={1000}
            placeholder={
              mode === "appointment" ? "z. B. Erika Muster, 040 123456, …" : "z. B. Wie bestelle ich ein Folgerezept?"
            }
            className="flex-1 resize-none rounded-md border border-slate-300 px-3 py-2 focus:border-brand-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="self-end rounded-md bg-brand-700 px-4 py-2 font-medium text-white disabled:opacity-40"
          >
            Senden
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Bitte geben Sie keine Gesundheitsdaten ein (Beschwerden, Diagnosen, Medikamente).
        </p>
      </form>
    </section>
  );
}

const SMALL_BUTTON =
  "rounded-md border border-brand-600 px-3 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50 disabled:opacity-40";
const PRIMARY_BUTTON =
  "rounded-md bg-brand-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-900 disabled:opacity-40";

const DRAFT_FIELDS = Object.keys(LABELS) as DraftField[];
const VALUE_LABELS: Record<string, string> = { neu: "Neupatient", bestehend: "bereits Patient" };

type MessageProps = {
  entry: Entry;
  active: boolean;
  mode: Mode;
  onHandover: () => void;
  onStartAppointment: () => void;
  onConfirm: (draft: AppointmentDraft) => void;
  onChange: () => void;
  onCancel: () => void;
};

function Message({ entry, active, mode, onHandover, onStartAppointment, onConfirm, onChange, onCancel }: MessageProps) {
  if (entry.role === "user") {
    return <p className="ml-8 rounded-lg bg-slate-100 px-3 py-2 whitespace-pre-wrap">{entry.text}</p>;
  }
  if (entry.role === "error") {
    return <p className="mr-8 rounded-lg bg-amber-50 px-3 py-2 text-amber-900">{entry.text}</p>;
  }

  const { reply, sessionId } = entry;
  if (reply.type === "emergency") {
    return (
      <p role="alert" className="mr-8 rounded-lg border border-red-300 bg-red-50 px-3 py-2 font-medium text-red-900">
        {reply.text}
      </p>
    );
  }

  if (reply.type === "appointment_draft") {
    const { draft } = reply;
    return (
      <div className="mr-8 rounded-lg border border-brand-600 bg-white px-3 py-2">
        <p>{reply.text}</p>
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          {DRAFT_FIELDS.map((f) => (
            <div key={f} className="contents">
              <dt className="text-slate-500">{LABELS[f]}</dt>
              <dd className="break-words">{VALUE_LABELS[draft[f]] ?? draft[f]}</dd>
            </div>
          ))}
        </dl>
        {active && mode === "appointment" && (
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => onConfirm(draft)} className={PRIMARY_BUTTON}>
              Bestätigen
            </button>
            <button type="button" onClick={onChange} className={SMALL_BUTTON}>
              Ändern
            </button>
            <button type="button" onClick={onCancel} className={SMALL_BUTTON}>
              Abbrechen
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mr-8 rounded-lg bg-brand-50 px-3 py-2">
      <p className="whitespace-pre-wrap">{reply.text}</p>
      {"offerAppointment" in reply && reply.offerAppointment && active && mode === "faq" && (
        <button type="button" onClick={onStartAppointment} className={`mt-2 ${PRIMARY_BUTTON}`}>
          Termin anfragen
        </button>
      )}
      {reply.type === "handover" && (
        <Link
          href="/kontakt"
          onClick={onHandover}
          className="mt-2 inline-block rounded-md bg-brand-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-900"
        >
          Zum Kontaktformular
        </Link>
      )}
      {reply.type === "answer" && reply.sources.length > 0 && (
        <div className="mt-2 border-t border-brand-100 pt-2">
          <p className="text-xs text-slate-500">Quellen:</p>
          <ul className="mt-1 space-y-0.5 text-xs text-brand-900">
            {reply.sources.map((s) => (
              <li key={s.section}>{s.section}</li>
            ))}
          </ul>
        </div>
      )}
      {reply.type === "answer" && reply.messageId && sessionId && (
        <FeedbackButtons messageId={reply.messageId} sessionId={sessionId} />
      )}
    </div>
  );
}

/** 👍/👎 unter einer Antwort (DECISIONS.md 051). Nach dem Klick nur noch ein Dank. */
function FeedbackButtons({ messageId, sessionId }: { messageId: number; sessionId: string }) {
  const [state, setState] = useState<"open" | "sending" | "done" | "error">("open");

  async function rate(rating: "up" | "down") {
    setState("sending");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, messageId, rating }),
      });
      setState(res.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "done") return <p className="mt-2 text-xs text-slate-500">Danke für Ihre Rückmeldung.</p>;
  return (
    <div className="mt-2 flex items-center gap-1 text-xs text-slate-500">
      <span>{state === "error" ? "Rückmeldung nicht gespeichert." : "War die Antwort hilfreich?"}</span>
      <button
        type="button"
        onClick={() => rate("up")}
        disabled={state === "sending"}
        aria-label="Antwort war hilfreich"
        className="rounded px-1.5 py-0.5 hover:bg-brand-100 disabled:opacity-40"
      >
        👍
      </button>
      <button
        type="button"
        onClick={() => rate("down")}
        disabled={state === "sending"}
        aria-label="Antwort war nicht hilfreich"
        className="rounded px-1.5 py-0.5 hover:bg-brand-100 disabled:opacity-40"
      >
        👎
      </button>
    </div>
  );
}
