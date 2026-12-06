"use client";

import { useState } from "react";
import { MESSAGE_MAX_LENGTH } from "@/lib/contact";

type Errors = Partial<Record<"name" | "contact" | "message" | "form", string>>;

export function ContactForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [messageLength, setMessageLength] = useState(0);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSending(true);
    setErrors({});
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) setSent(true);
      else setErrors((await res.json()).errors ?? { form: "Fehler beim Senden." });
    } catch {
      setErrors({ form: "Keine Verbindung. Bitte versuchen Sie es erneut." });
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <p role="status" className="mt-8 rounded-xl bg-brand-50 px-4 py-3 text-brand-900">
        Vielen Dank! Ihre Anfrage ist bei uns angekommen. Wir melden uns innerhalb von zwei Werktagen.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
      <Field id="name" label="Name" error={errors.name}>
        <input id="name" name="name" autoComplete="name" required className={inputClass} />
      </Field>
      <Field id="contact" label="Telefon oder E-Mail" error={errors.contact}>
        <input id="contact" name="contact" autoComplete="email" required className={inputClass} />
      </Field>
      <Field id="message" label={`Ihr Anliegen (${messageLength}/${MESSAGE_MAX_LENGTH})`} error={errors.message}>
        <textarea
          id="message"
          name="message"
          rows={5}
          maxLength={MESSAGE_MAX_LENGTH}
          required
          onChange={(e) => setMessageLength(e.target.value.length)}
          className={inputClass}
        />
      </Field>
      {errors.form && <p className="text-sm text-red-700">{errors.form}</p>}
      <button
        type="submit"
        disabled={sending}
        className="inline-flex min-h-11 items-center rounded-full bg-brand-700 px-6 font-medium text-white hover:bg-brand-900 disabled:opacity-50"
      >
        {sending ? "Wird gesendet …" : "Anfrage senden"}
      </button>
    </form>
  );
}

const inputClass =
  "mt-1.5 block w-full rounded-xl border border-line bg-white px-3 py-2.5 focus:border-brand-700 focus-visible:outline-offset-0";

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
