/**
 * Fact-check lessons against trusted medical sources (usage billed to the account owner's AI budget).
 *   npx tsx --conditions=react-server scripts/check-lessons.mts            # all lessons not yet checked
 *   npx tsx --conditions=react-server scripts/check-lessons.mts <slug>...  # specific topics
 */
import { config } from "dotenv";

config({ path: ".env.local" });

const { db } = await import("../src/server/db/client");
const { sql } = await import("drizzle-orm");
const { checkLesson } = await import("../src/server/ai/fact-checker");

const users = (await db.execute(sql`select id from auth.users order by created_at limit 2`)) as unknown as { id: string }[];
if (users.length !== 1) throw new Error("Expected exactly one account (personal install).");
const userId = users[0].id;

const slugs = process.argv.slice(2);
const rows = (await db.execute(
  slugs.length
    ? sql`select l.id, t.slug from lessons l join topics t on t.id = l.topic_id where l.owner_id is null and t.slug = any(${slugs})`
    : sql`select l.id, t.slug from lessons l join topics t on t.id = l.topic_id where l.owner_id is null and l.status <> 'source_grounded'`,
)) as unknown as { id: string; slug: string }[];

// All lessons in parallel (each checks its parts in parallel too).
await Promise.all(
  rows.map(async (r) => {
    const t = performance.now();
    try {
      const res = await checkLesson(userId, r.id);
      const lines = [`\n${res.allChecked ? "✓" : "!"} ${r.slug} (${Math.round((performance.now() - t) / 1000)}s) ${res.allChecked ? "fully checked" : "NOT fully checked"}`];
      res.sections.forEach((s, i) =>
        lines.push(`   part ${i + 1}: ${s.result}${s.sources >= 0 ? `, ${s.sources} sources` : " (already checked)"}${s.issues.length ? ` — ${s.issues.join(" | ").slice(0, 300)}` : ""}`),
      );
      if (res.extras.issues.length) lines.push(`   cases/flashcards: ${res.extras.issues.join(" | ").slice(0, 300)}`);
      console.log(lines.join("\n"));
    } catch (e) {
      console.log(`✗ ${r.slug}: ${e instanceof Error ? e.message : e}`);
    }
  }),
);
const [cost] = (await db.execute(sql`select coalesce(sum(cost_usd),0)::float c from ai_usage where feature = 'fact_check' and created_at > now() - interval '30 minutes'`)) as unknown as { c: number }[];
console.log(`\nfact-check cost this run ≈ $${cost.c.toFixed(2)}`);
process.exit(0);
