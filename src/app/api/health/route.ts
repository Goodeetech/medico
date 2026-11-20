import { NextResponse } from "next/server";
import postgres from "postgres";

/**
 * Public, secret-free health check: is the server configured, and can it reach the database and
 * Supabase Auth quickly? Reports only booleans, timings and the deploy region/commit.
 */
export const maxDuration = 30;

async function timed<T>(fn: () => Promise<T>): Promise<{ ok: boolean; ms: number; error?: string }> {
  const t = performance.now();
  try {
    await fn();
    return { ok: true, ms: Math.round(performance.now() - t) };
  } catch (e) {
    // Error class/code only: never echo connection strings or credentials.
    const err = e as { code?: string; name?: string };
    return { ok: false, ms: Math.round(performance.now() - t), error: err.code ?? err.name ?? "error" };
  }
}

/** `?deep=1`: run the Home page's read-only data functions for a blank random user and time each. */
async function deepCheck() {
  const { randomUUID } = await import("node:crypto");
  const learning = await import("@/server/repos/learning");
  const profile = await import("@/server/repos/profile");
  const curriculum = await import("@/server/repos/curriculum");
  const id = randomUUID();
  const run = (name: string, fn: () => Promise<unknown>) =>
    Promise.race([
      timed(fn).then((r) => ({ name, ...r })),
      new Promise<{ name: string; ok: false; ms: number; error: string }>((res) => setTimeout(() => res({ name, ok: false, ms: 10_000, error: "TIMEOUT" }), 10_000)),
    ]);
  const results = [];
  for (const [name, fn] of [
    ["listPostingsForUser", () => profile.listPostingsForUser(id)],
    ["listExams", () => profile.listExams(id, { upcomingOnly: true })],
    ["getLearnerStats", () => learning.getLearnerStats(id)],
    ["listLessonsWithProgress", () => learning.listLessonsWithProgress(id)],
    ["listSubjects", () => curriculum.listSubjects(id)],
    ["countDue", () => learning.countDue(id)],
  ] as const) {
    results.push(await run(name, fn));
  }
  return results;
}

export async function GET(request: Request) {
  if (new URL(request.url).searchParams.get("deep") === "1") {
    return NextResponse.json({ deep: await deepCheck() }, { headers: { "Cache-Control": "no-store" } });
  }
  const env = {
    supabaseUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    supabaseKey: Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
    databaseUrl: Boolean(process.env.DATABASE_URL),
    openaiKey: Boolean(process.env.OPENAI_API_KEY),
  };

  let dbHost: string | null = null;
  let dbPort: string | null = null;
  try {
    const u = new URL(process.env.DATABASE_URL ?? "");
    dbHost = u.hostname;
    dbPort = u.port;
  } catch {
    dbHost = "unparseable";
  }

  const database = env.databaseUrl
    ? await timed(async () => {
        const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1, connect_timeout: 8 });
        try {
          await sql`select 1`;
          await sql`select count(*) from topics`;
        } finally {
          await sql.end({ timeout: 2 });
        }
      })
    : { ok: false, ms: 0, error: "DATABASE_URL missing" };

  const auth = env.supabaseUrl
    ? await timed(async () => {
        const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/.well-known/jwks.json`, { signal: AbortSignal.timeout(8000) });
        if (!r.ok) throw Object.assign(new Error(), { code: `HTTP_${r.status}` });
      })
    : { ok: false, ms: 0, error: "SUPABASE_URL missing" };

  return NextResponse.json(
    {
      region: process.env.VERCEL_REGION ?? "local",
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
      env,
      databaseTarget: { host: dbHost, port: dbPort },
      database,
      auth,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
