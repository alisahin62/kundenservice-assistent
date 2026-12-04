import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Admin-Anmeldung – Hausarztpraxis am Elbufer (Demo)" };

export default function LoginPage() {
  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-6 py-16">
      <h1 className="text-2xl font-semibold text-brand-900">Admin-Anmeldung</h1>
      <p className="mt-2 mb-6 text-sm text-slate-600">Nur für das Praxisteam.</p>
      <LoginForm />
    </main>
  );
}
