"use client";

import { useActionState } from "react";
import { reindexAll, uploadDocument, type DocumentState } from "../../actions";

function Status({ state }: { state: DocumentState }) {
  if (state.error) return <p role="alert" className="text-sm text-red-700">{state.error}</p>;
  if (state.message) return <p role="status" className="text-sm text-green-800">{state.message}</p>;
  return null;
}

export function UploadForm() {
  const [state, action, pending] = useActionState<DocumentState, FormData>(uploadDocument, {});
  return (
    <form action={action} className="space-y-2">
      <label htmlFor="file" className="block text-sm font-medium">
        Markdown-Datei (.md, höchstens 200 KB)
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <input id="file" name="file" type="file" accept=".md,text/markdown" required className="text-sm" />
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-900 disabled:opacity-40"
        >
          {pending ? "Wird eingelesen …" : "Hochladen"}
        </button>
      </div>
      <p className="text-xs text-slate-500">Eine Datei mit gleichem Namen ersetzt das vorhandene Dokument.</p>
      <Status state={state} />
    </form>
  );
}

export function ReindexForm() {
  const [state, action, pending] = useActionState<DocumentState>(reindexAll, {});
  return (
    <form action={action} className="space-y-2">
      <button
        type="submit"
        disabled={pending}
        className="rounded-md border border-brand-600 px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50 disabled:opacity-40"
      >
        {pending ? "Wird neu eingelesen …" : "Alle neu einlesen"}
      </button>
      <Status state={state} />
    </form>
  );
}
