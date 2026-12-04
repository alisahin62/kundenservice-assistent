// Data Access Layer für den Admin-Zugang (DECISIONS.md 034).
// Jede Admin-Seite und jede Server Action ruft requireAdmin() auf, bevor sie Daten anfasst.
import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireEnv } from "@/lib/llm/http";
import { createToken, SESSION_TTL_MS, verifyToken } from "./session";

const COOKIE_NAME = "admin_session";

export async function isAdmin(): Promise<boolean> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  // verifyToken liest die Uhrzeit. Mit cacheComponents muss das ausdrücklich zur Anfragezeit passieren.
  await io();
  return verifyToken(token, requireEnv("SESSION_SECRET"));
}

export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
}

/** Nur in Server Actions aufrufen: Cookies lassen sich nur dort setzen. */
export async function startSession(): Promise<void> {
  (await cookies()).set(COOKIE_NAME, createToken(requireEnv("SESSION_SECRET")), {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete({ name: COOKIE_NAME, path: "/admin" });
}
