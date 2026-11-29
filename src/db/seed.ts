/** Resets the demo accounts:  pnpm db:seed */
import { config } from "dotenv";
config({ path: ".env.local" });

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { resetDemo } from "./demo";
import * as schema from "./schema";

const client = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1, max_pipeline: 1 });
resetDemo(drizzle(client, { schema }))
  .then((n) => console.log("Seeded", n))
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => client.end());
