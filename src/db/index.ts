import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pg?: ReturnType<typeof postgres> };

// Supabase's transaction pooler does not support prepared statements. Idle connections are closed
// after 20s so a socket silently dropped by the network is never reused (that showed up as 30s hangs).
const client = globalForDb.pg ?? postgres(process.env.DATABASE_URL!, {
  prepare: false,
  max: 5,
  idle_timeout: 20,
  max_lifetime: 60 * 10,
  connect_timeout: 10,
});
if (process.env.NODE_ENV !== "production") globalForDb.pg = client;

export const db = drizzle(client, { schema });
export { schema };
