import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Db = PostgresJsDatabase<typeof schema>;

declare global {
  var __medicoDb: Db | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

function createDb(): Db {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. See README → Setup.");
  // Supabase's transaction pooler (Supavisor, port 6543) does not support prepared statements, and it
  // HANGS on pipelined queries: the answers never arrive and the half-finished sessions block the pool
  // until statement_timeout (see the postgres.js README, "Connection poolers"). max_pipeline: 1 sends
  // one query per connection at a time; query_timeout makes anything that still stalls fail instead of
  // hanging the page. Serverless-friendly: fail fast (connect_timeout), drop idle sockets the pooler may
  // have closed (idle_timeout), and recycle long-lived ones (max_lifetime). Values in seconds.
  const client = postgres(url, {
    prepare: false,
    max: 5,
    max_pipeline: 1,
    query_timeout: 20,
    connect_timeout: 10,
    idle_timeout: 20,
    max_lifetime: 60 * 10,
  });
  return drizzle({ client, schema });
}

/** Created on first use (not at import), so builds work without a database. One pool per process. */
function getDb(): Db {
  globalThis.__medicoDb ??= createDb();
  return globalThis.__medicoDb;
}

export const db: Db = new Proxy({} as Db, {
  get(_target, prop) {
    const real = getDb();
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});
