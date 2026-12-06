// Geschützter Admin-Bereich. Das Layout selbst ist statisch; geprüft wird in jeder Seite (DECISIONS.md 034).
import type { Metadata } from "next";
import Link from "next/link";
import { logout } from "../actions";

export const metadata: Metadata = { title: "Admin – Hausarztpraxis am Elbufer (Demo)" };

const LINKS = [
  { href: "/admin", label: "Anfragen" },
  { href: "/admin/chats", label: "Chats" },
  { href: "/admin/rueckmeldungen", label: "Rückmeldungen" },
  { href: "/admin/wissensluecken", label: "Wissenslücken" },
  { href: "/admin/dokumente", label: "Dokumente" },
] as const;

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <header className="border-b border-brand-100 bg-brand-900 text-white">
        <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3 text-sm">
          <span className="font-semibold">Praxis-Admin</span>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="underline-offset-4 hover:underline">
              {l.label}
            </Link>
          ))}
          <form action={logout} className="ml-auto">
            <button type="submit" className="rounded px-2 py-1 hover:bg-brand-700">
              Abmelden
            </button>
          </form>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8">{children}</main>
    </>
  );
}
