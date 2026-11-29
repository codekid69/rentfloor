import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pg?: ReturnType<typeof postgres> };

// Supabase's transaction pooler (Supavisor, port 6543) needs two settings:
// - prepare: false, because it does not support prepared statements.
// - max_pipeline: 1. postgres-js pipelines many queries down one connection by default, and the
//   pooler stalls on that under concurrency: 60 parallel queries hung until timeout, against 0.58s
//   with max_pipeline 1. That was the cause of the 30s "Saving..." hangs.
// Idle connections are closed after 20s so a socket dropped by the network is never reused.
const client = globalForDb.pg ?? postgres(process.env.DATABASE_URL!, {
  prepare: false,
  max_pipeline: 1,
  max: 5,
  idle_timeout: 20,
  max_lifetime: 60 * 10,
  connect_timeout: 10,
});
if (process.env.NODE_ENV !== "production") globalForDb.pg = client;

export const db = drizzle(client, { schema });
export { schema };
