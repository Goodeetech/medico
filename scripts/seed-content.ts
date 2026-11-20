/**
 * Idempotent content seed for the sample lessons: `npm run db:seed-content`.
 *
 * IDs are deterministic (derived from topic slug + position), so re-running updates rows in
 * place: learners' attempts and FSRS cards that point at these questions survive edits.
 * Content is written as `ai_draft` (never "validated") per docs/ARCHITECTURE.md §2.9.
 */
import { createHash } from "node:crypto";
import { config } from "dotenv";
import postgres from "postgres";
import { SAMPLE_LESSONS } from "../src/server/content/sample-lessons";
import type { ContentQuestion } from "../src/server/content/types";

config({ path: ".env.local" });

const SOURCE = "sample (hand-authored)";

/** Name-based UUID (v5 layout, SHA-1) in a fixed namespace. */
function stableId(name: string): string {
  const h = createHash("sha1").update(`medico:${name}`).digest();
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString("hex");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
}

async function main() {
  const url = process.env.DATABASE_URL_DIRECT ?? process.env.DATABASE_URL;
  if (!url) throw new Error("Set DATABASE_URL in .env.local");
  const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
  const started = performance.now();

  const slugs = SAMPLE_LESSONS.map((l) => l.topicSlug);
  const topicRows = await sql`select id, slug from topics where owner_id is null and slug = any(${slugs})`;
  const topicId = new Map(topicRows.map((r) => [r.slug as string, r.id as string]));
  for (const s of slugs) if (!topicId.has(s)) throw new Error(`Unknown topic slug: ${s}`);

  const lessons: Record<string, unknown>[] = [];
  const sections: Record<string, unknown>[] = [];
  const questions: Record<string, unknown>[] = [];
  const options: Record<string, unknown>[] = [];
  const cards: Record<string, unknown>[] = [];

  const addQuestion = (id: string, tId: string, sectionId: string | null, q: ContentQuestion) => {
    questions.push({
      id,
      topic_id: tId,
      lesson_section_id: sectionId,
      type: q.tier === 3 ? "vignette" : "mcq",
      tier: q.tier,
      stem: q.stem,
      explanation: q.explanation,
      difficulty: q.difficulty ?? (q.tier === 3 ? 4 : 3),
      status: "ai_draft",
      generated_by_model: SOURCE,
    });
    if (q.options.filter((o) => o.correct).length !== 1) throw new Error(`Question needs exactly one correct option: ${q.stem}`);
    q.options.forEach((o, k) =>
      options.push({
        id: stableId(`${id}:o${k}`),
        question_id: id,
        label: String.fromCharCode(65 + k),
        text: o.text,
        is_correct: Boolean(o.correct),
        rationale: o.rationale,
        sort_order: k,
      }),
    );
  };

  for (const l of SAMPLE_LESSONS) {
    const tId = topicId.get(l.topicSlug)!;
    const lessonId = stableId(`${l.topicSlug}:lesson:v1`);
    lessons.push({ id: lessonId, topic_id: tId, version: 1, status: "ai_draft", intro: l.intro, generated_by_model: SOURCE });
    l.sections.forEach((s, i) => {
      const sectionId = stableId(`${l.topicSlug}:section:${i}`);
      sections.push({ id: sectionId, lesson_id: lessonId, seq: i, kind: s.kind, title: s.title, body_md: s.body, risk_level: "normal" });
      if (!s.checkpoint.some((q) => q.tier >= 2)) throw new Error(`Section "${s.title}" needs a tier ≥ 2 checkpoint question`);
      s.checkpoint.forEach((q, j) => addQuestion(stableId(`${l.topicSlug}:s${i}:q${j}`), tId, sectionId, q));
    });
    l.boss.forEach((q, j) => addQuestion(stableId(`${l.topicSlug}:boss:${j}`), tId, null, q));
    l.flashcards.forEach((c, j) =>
      cards.push({ id: stableId(`${l.topicSlug}:fc:${j}`), topic_id: tId, front: c.front, back: c.back, status: "ai_draft", generated_by_model: SOURCE }),
    );
  }

  await sql.begin(async (tx) => {
    await tx`insert into lessons ${tx(lessons)} on conflict (id) do update set
      intro = excluded.intro, status = excluded.status, generated_by_model = excluded.generated_by_model, updated_at = now()`;
    await tx`insert into lesson_sections ${tx(sections)} on conflict (id) do update set
      seq = excluded.seq, kind = excluded.kind, title = excluded.title, body_md = excluded.body_md, updated_at = now()`;
    await tx`insert into questions ${tx(questions)} on conflict (id) do update set
      lesson_section_id = excluded.lesson_section_id, type = excluded.type, tier = excluded.tier, stem = excluded.stem,
      explanation = excluded.explanation, difficulty = excluded.difficulty, updated_at = now()`;
    await tx`insert into question_options ${tx(options)} on conflict (id) do update set
      label = excluded.label, text = excluded.text, is_correct = excluded.is_correct, rationale = excluded.rationale,
      sort_order = excluded.sort_order`;
    await tx`insert into flashcards ${tx(cards)} on conflict (id) do update set
      front = excluded.front, back = excluded.back, updated_at = now()`;
    // Options removed from the source disappear; questions are kept (attempts may reference them).
    const questionIds = questions.map((q) => q.id as string);
    const optionIds = options.map((o) => o.id as string);
    await tx`delete from question_options where question_id = any(${questionIds}::uuid[]) and not (id = any(${optionIds}::uuid[]))`;
    await tx`update topics set is_sample = true where id = any(${[...topicId.values()]}::uuid[])`;
  });

  console.log(`Seeded sample content in ${Math.round(performance.now() - started)} ms:`, {
    lessons: lessons.length,
    sections: sections.length,
    questions: questions.length,
    options: options.length,
    flashcards: cards.length,
  });
  await sql.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
