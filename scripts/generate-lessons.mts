/**
 * Pre-generate lessons from the command line (usage is billed to the account owner's AI budget).
 *   npx tsx --conditions=react-server scripts/generate-lessons.mts acute-kidney-injury [more-slugs...]
 */
import { config } from "dotenv";

config({ path: ".env.local" });

const { db } = await import("../src/server/db/client");
const { sql } = await import("drizzle-orm");
const { generateLessonForTopic } = await import("../src/server/ai/lesson-generator");

const slugs = process.argv.slice(2);
if (slugs.length === 0) {
  console.error("Usage: generate-lessons.mts <topic-slug> [...]");
  process.exit(1);
}
const users = (await db.execute(sql`select id from auth.users order by created_at limit 2`)) as unknown as { id: string }[];
if (users.length !== 1) throw new Error("Expected exactly one account (personal install).");
const userId = users[0].id;

for (const slug of slugs) {
  const [topic] = (await db.execute(sql`select id from topics where slug = ${slug} and owner_id is null`)) as unknown as { id: string }[];
  if (!topic) {
    console.log(`✗ ${slug}: unknown topic`);
    continue;
  }
  const t = performance.now();
  try {
    const r = await generateLessonForTopic(userId, topic.id);
    const [usage] = (await db.execute(
      sql`select coalesce(sum(cost_usd),0)::float cost, coalesce(sum(output_tokens),0)::int out from ai_usage where user_id = ${userId} and created_at > now() - interval '10 minutes'`,
    )) as unknown as { cost: number; out: number }[];
    console.log(`✓ ${slug}: ${r.status} in ${Math.round((performance.now() - t) / 1000)}s (recent usage ≈ $${usage.cost.toFixed(3)}, ${usage.out} output tokens)`);
  } catch (e) {
    console.log(`✗ ${slug}: ${e instanceof Error ? e.message : e}`);
  }
}
process.exit(0);
