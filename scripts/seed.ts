/**
 * Idempotent catalogue seed: `npm run db:seed`.
 * Upserts shared (owner_id IS NULL) curriculum rows. Never touches user data or user-owned rows.
 *
 * Bulk by design: each table is one multi-row INSERT … ON CONFLICT DO UPDATE, so the whole
 * catalogue loads in ~10 round-trips instead of ~4 per topic (which took minutes over a
 * transatlantic connection). Rows are matched by slug, so existing IDs — and any learner
 * progress attached to them — are preserved.
 */
import { config } from "dotenv";
import postgres from "postgres";
import { CURRICULUM, SYSTEMS, TOPIC_RELATIONS } from "../src/server/curriculum/seed-data";

config({ path: ".env.local" });

/** Must match the expression in the *_owner_uq unique indexes (drizzle/0000_init.sql). */
const OWNER_KEY = "coalesce(owner_id, '00000000-0000-0000-0000-000000000000'::uuid)";

async function main() {
  const url = process.env.DATABASE_URL_DIRECT ?? process.env.DATABASE_URL;
  if (!url) throw new Error("Set DATABASE_URL (or DATABASE_URL_DIRECT) in .env.local");
  const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
  const started = performance.now();
  const ownerKey = sql.unsafe(OWNER_KEY);

  const counts = await sql.begin(async (tx) => {
    // ── systems ──
    const systemRows = await tx`
      insert into systems ${tx(SYSTEMS.map(([slug, name]) => ({ slug, name })), "slug", "name")}
      on conflict (slug) do update set name = excluded.name, updated_at = now()
      returning id, slug`;
    const systemId = new Map(systemRows.map((r) => [r.slug as string, r.id as string]));

    // ── subjects ──
    const subjectRows = await tx`
      insert into subjects ${tx(
        CURRICULUM.map((s, i) => ({ slug: s.slug, name: s.name, description: s.description, is_major: s.isMajor, sort_order: i })),
        "slug", "name", "description", "is_major", "sort_order",
      )}
      on conflict (slug, (${ownerKey})) do update set
        name = excluded.name, description = excluded.description, is_major = excluded.is_major,
        sort_order = excluded.sort_order, updated_at = now()
      returning id, slug`;
    const subjectId = new Map(subjectRows.map((r) => [r.slug as string, r.id as string]));

    // ── postings ──
    const postingRows = await tx`
      insert into postings ${tx(
        CURRICULUM.flatMap((s) =>
          s.postings.map((p, i) => ({ subject_id: subjectId.get(s.slug)!, slug: p.slug, name: p.name, sort_order: i })),
        ),
        "subject_id", "slug", "name", "sort_order",
      )}
      on conflict (slug, (${ownerKey})) do update set
        subject_id = excluded.subject_id, name = excluded.name, sort_order = excluded.sort_order, updated_at = now()
      returning id, slug`;
    const postingId = new Map(postingRows.map((r) => [r.slug as string, r.id as string]));

    // ── specialties (unique per subject) ──
    const specialtyRows = await tx`
      insert into specialties ${tx(
        CURRICULUM.flatMap((s) =>
          s.specialties.map((sp, i) => ({ subject_id: subjectId.get(s.slug)!, slug: sp.slug, name: sp.name, sort_order: i })),
        ),
        "subject_id", "slug", "name", "sort_order",
      )}
      on conflict (subject_id, slug, (${ownerKey})) do update set
        name = excluded.name, sort_order = excluded.sort_order, updated_at = now()
      returning id, subject_id, slug`;
    const specialtyId = new Map(specialtyRows.map((r) => [`${r.subject_id}/${r.slug}`, r.id as string]));

    // ── topics ──
    const topicInput = CURRICULUM.flatMap((s) =>
      s.specialties.flatMap((sp) =>
        sp.topics.map((t, i) => ({
          specialty_id: specialtyId.get(`${subjectId.get(s.slug)}/${sp.slug}`)!,
          system_id: t.system ? (systemId.get(t.system) ?? null) : null,
          slug: t.slug,
          title: t.title,
          difficulty: t.difficulty ?? 3,
          lesson_template: t.template ?? "clinical",
          sort_order: i,
        })),
      ),
    );
    const topicRows = await tx`
      insert into topics ${tx(topicInput, "specialty_id", "system_id", "slug", "title", "difficulty", "lesson_template", "sort_order")}
      on conflict (slug, (${ownerKey})) do update set
        specialty_id = excluded.specialty_id, system_id = excluded.system_id, title = excluded.title,
        difficulty = excluded.difficulty, lesson_template = excluded.lesson_template,
        sort_order = excluded.sort_order, updated_at = now()
      returning id, slug`;
    const topicId = new Map(topicRows.map((r) => [r.slug as string, r.id as string]));

    // ── posting ↔ topic links: rebuild for catalogue rows (topics can move between specialties) ──
    const catalogueTopicIds = [...topicId.values()];
    const cataloguePostingIds = [...postingId.values()];
    await tx`delete from posting_topics where posting_id = any(${cataloguePostingIds}::uuid[]) and topic_id = any(${catalogueTopicIds}::uuid[])`;
    const links = CURRICULUM.flatMap((s) =>
      s.specialties.flatMap((sp) =>
        sp.topics.flatMap((t) => sp.postings.map((p) => {
          const pid = postingId.get(p);
          if (!pid) throw new Error(`Unknown posting ${p} in ${sp.slug}`);
          return { posting_id: pid, topic_id: topicId.get(t.slug)! };
        })),
      ),
    );
    await tx`insert into posting_topics ${tx(links, "posting_id", "topic_id")} on conflict do nothing`;

    // ── relations: rebuild between catalogue topics ──
    await tx`delete from topic_relations where from_topic_id = any(${catalogueTopicIds}::uuid[]) and to_topic_id = any(${catalogueTopicIds}::uuid[])`;
    const relations = TOPIC_RELATIONS.map(([from, to, kind]) => {
      const f = topicId.get(from);
      const t = topicId.get(to);
      if (!f || !t) throw new Error(`Relation references unknown topic: ${from} → ${to}`);
      return { from_topic_id: f, to_topic_id: t, kind };
    });
    await tx`insert into topic_relations ${tx(relations, "from_topic_id", "to_topic_id", "kind")} on conflict do nothing`;

    // ── tidy: catalogue specialties that are no longer in the seed and now hold no topics ──
    const keep = [...specialtyId.values()];
    const removed = await tx`
      delete from specialties s
      where s.owner_id is null and not (s.id = any(${keep}::uuid[]))
        and not exists (select 1 from topics t where t.specialty_id = s.id)
      returning s.slug`;

    return {
      systems: systemRows.length,
      subjects: subjectRows.length,
      postings: postingRows.length,
      specialties: specialtyRows.length,
      topics: topicRows.length,
      links: links.length,
      relations: relations.length,
      removedEmptySpecialties: removed.length,
    };
  });

  console.log(`Seeded catalogue in ${Math.round(performance.now() - started)} ms:`, counts);
  await sql.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
