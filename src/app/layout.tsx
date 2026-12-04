import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

// next/font lädt die Schrift beim Build herunter und liefert sie selbst aus:
// Besucher stellen keine Verbindung zu Google her (DSGVO).
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Hausarztpraxis am Elbufer (Demo)",
  description: "Fiktive Hausarztpraxis mit KI-Assistent – Portfolio-Projekt",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="de" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <p className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-950">
          Demo-Projekt: Die „Hausarztpraxis am Elbufer“ ist frei erfunden. Es gibt keine echte Praxis.
        </p>
        {children}
      </body>
    </html>
  );
}
