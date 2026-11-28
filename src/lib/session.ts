import { SignJWT, jwtVerify } from "jose";

export const DEMO = { manager: "manager@demo.rentfloor.app", tenant: "tenant@demo.rentfloor.app" } as const;

export const SESSION_COOKIE = "rf_session";
export type Role = "manager" | "tenant";
export type Session = { userId: string; role: Role; name: string; demo?: boolean };

const key = () => {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must be set to at least 32 characters.");
  return new TextEncoder().encode(secret);
};

export async function signSession(s: Session) {
  return new SignJWT({ role: s.role, name: s.name, demo: !!s.demo })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(s.userId)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(key());
}

export async function verifySession(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    if (!payload.sub || (payload.role !== "manager" && payload.role !== "tenant")) return null;
    return { userId: payload.sub, role: payload.role, name: String(payload.name ?? ""), demo: payload.demo === true };
  } catch {
    return null;
  }
}
