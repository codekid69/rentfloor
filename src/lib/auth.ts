import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { SESSION_COOKIE, signSession, verifySession, type Session } from "./session";

export async function startSession(s: Session) {
  const token = await signSession(s);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** A signed cookie plus a check that the user still exists (accounts can be deleted, demo data is reset). */
export const getSession = cache(async () => {
  const s = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!s) return null;
  const [u] = await db.select({ role: users.role }).from(users).where(eq(users.id, s.userId)).limit(1);
  return u && u.role === s.role ? s : null;
});

/**
 * Every manager page and server action calls this. The middleware only checks the cookie signature,
 * so this is the real guard. A stale cookie goes through /logout, which clears it, to avoid a
 * redirect loop with the middleware.
 */
export async function requireManager() {
  const s = await getSession();
  if (!s || s.role !== "manager") redirect("/logout");
  return s;
}

export async function requireTenant() {
  const s = await getSession();
  if (!s || s.role !== "tenant") redirect("/logout");
  return s;
}
