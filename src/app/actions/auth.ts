"use server";
import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { users, tenants } from "@/db/schema";
import { endSession, startSession } from "@/lib/auth";
import { DEMO } from "@/lib/session";
import { resetDemo } from "@/db/demo";
import { getSession } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { firstIssue, type FormState } from "./guards";


const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  password: z.string().min(1, "Enter your password."),
});

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const [u] = await db.select().from(users).where(eq(users.email, parsed.data.email)).limit(1);
  // Same message for unknown email and wrong password.
  if (!u || !(await bcrypt.compare(parsed.data.password, u.passwordHash))) {
    return { error: "Email or password is incorrect." };
  }
  await startSession({ userId: u.id, role: u.role, name: u.name });
  redirect(u.role === "manager" ? "/dashboard" : "/portal");
}

export async function demoLogin(role: "manager" | "tenant") {
  const [u] = await db.select().from(users).where(eq(users.email, DEMO[role])).limit(1);
  if (!u) {
    await resetDemo(db);
    return demoLogin(role);
  }
  await startSession({ userId: u.id, role: u.role, name: u.name, demo: true });
  redirect(role === "manager" ? "/dashboard" : "/portal");
}

const signupSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  password: z.string().min(8, "Use at least 8 characters for the password.").max(72),
  role: z.enum(["manager", "tenant"]),
});

export async function signup(_: FormState, form: FormData): Promise<FormState> {
  const parsed = signupSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { name, email, password, role } = parsed.data;
  if (email.endsWith("@demo.propdesk.in")) return { error: "That email is reserved for the demo accounts." };

  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (exists) return { error: "An account with this email already exists. Sign in instead." };

  if (role === "tenant") {
    // A tenant can only join if a manager has already added them with this email.
    const invited = await db.select({ id: tenants.id }).from(tenants)
      .where(sql`lower(${tenants.email}) = ${email} and ${tenants.userId} is null`);
    if (!invited.length) {
      return { error: "No manager has added this email as a tenant yet. Ask your property manager to add you, then sign up." };
    }
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await db.transaction(async (tx) => {
    const [u] = await tx.insert(users).values({ name, email, passwordHash, role }).returning();
    if (role === "tenant") {
      await tx.update(tenants).set({ userId: u!.id })
        .where(sql`lower(${tenants.email}) = ${email} and ${tenants.userId} is null`);
    }
    return u!;
  });
  await startSession({ userId: user.id, role: user.role, name: user.name });
  redirect(role === "manager" ? "/dashboard" : "/portal");
}

export async function logout() {
  await endSession();
  redirect("/login");
}

/** Rebuilds the sample data. Only a demo session can call it, and it only touches demo rows. */
export async function resetDemoData() {
  const s = await getSession();
  if (!s?.demo) redirect("/login");
  await resetDemo(db);
  revalidatePath("/", "layout");
  // Demo user ids change on reset, so sign in again as the same role.
  return demoLogin(s.role);
}
