import "server-only";
import { and, asc, eq, max } from "drizzle-orm";
import { examinerMarks, recogniseSteps } from "@/server/osce/ai";
import { scoreAttempt } from "@/server/osce/engine";
import { getStation, STATIONS } from "@/server/osce/stations";
import { db } from "@/server/db/client";
import { osceActions, osceAttempts, osceScores, xpTransactions } from "@/server/db/schema";
import { normaliseForQuote } from "./clinical";

/** All functions take `userId` explicitly. */

async function loadOwned(userId: string, attemptId: string) {
  const [a] = await db.select().from(osceAttempts).where(and(eq(osceAttempts.id, attemptId), eq(osceAttempts.userId, userId)));
  if (!a) throw new Error("Attempt not found");
  const st = getStation(a.stationSlug);
  if (!st) throw new Error("Station no longer exists");
  return { a, st };
}

const actionsOf = (attemptId: string) => db.select().from(osceActions).where(eq(osceActions.attemptId, attemptId)).orderBy(asc(osceActions.seq));

/** Steps in the order first performed. */
function performedSteps(actions: { stepKeys: string[] }[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const a of actions) {
    for (const k of a.stepKeys) {
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(k);
    }
  }
  return out;
}

export async function listStationsWithBest(userId: string) {
  const best = await db
    .select({ slug: osceAttempts.stationSlug, best: max(osceAttempts.score) })
    .from(osceAttempts)
    .where(and(eq(osceAttempts.userId, userId), eq(osceAttempts.status, "scored")))
    .groupBy(osceAttempts.stationSlug);
  const by = new Map(best.map((b) => [b.slug, b.best]));
  return STATIONS.map((s) => ({ slug: s.slug, title: s.title, category: s.category, minutes: Math.round(s.durationS / 60), scenario: s.scenario, best: by.get(s.slug) ?? null }));
}

export async function startAttempt(userId: string, slug: string) {
  const st = getStation(slug);
  if (!st) throw new Error("Unknown station");
  const [a] = await db.insert(osceAttempts).values({ userId, stationSlug: st.slug, stationVersion: st.version }).returning({ id: osceAttempts.id });
  return a.id;
}

export async function getAttemptView(userId: string, attemptId: string) {
  const { a, st } = await loadOwned(userId, attemptId);
  const actions = await actionsOf(attemptId);
  return {
    id: a.id,
    status: a.status,
    startedAt: a.startedAt.toISOString(),
    station: { title: st.title, task: st.task, scenario: st.scenario, durationS: st.durationS, readingS: st.readingS, questions: st.examinerQuestions.map((q) => ({ id: q.id, question: q.question })) },
    log: actions.filter((x) => x.kind === "narrate").map((x) => ({ seq: x.seq, input: x.input, output: x.output })),
  };
}

export async function narrate(userId: string, attemptId: string, text: string) {
  const { a, st } = await loadOwned(userId, attemptId);
  if (a.status !== "active") throw new Error("This station has ended");
  const actions = await actionsOf(attemptId);
  const already = new Set(performedSteps(actions));
  const keys = await recogniseSteps(userId, st, text);
  const fresh = keys.filter((k) => !already.has(k));
  const findings = keys.map((k) => st.steps.find((x) => x.key === k)!.finding);
  const output = findings.length ? findings.join("\n") : "The examiner watches. (Describe a specific step: what you do and what you look for.)";
  await db.insert(osceActions).values({ attemptId, userId, seq: actions.length, kind: "narrate", input: text, output, stepKeys: fresh });
  return { output };
}

export async function submitAttempt(userId: string, attemptId: string, answers: { id: string; answer: string }[]) {
  const { a, st } = await loadOwned(userId, attemptId);
  if (a.status !== "active") throw new Error("This station has ended");
  const actions = await actionsOf(attemptId);
  const performed = performedSteps(actions);
  const performedSummary = performed.length
    ? performed.map((k, i) => `${i + 1}. ${st.steps.find((x) => x.key === k)!.label}`).join("\n") +
      `\nNot done: ${st.steps.filter((x) => !performed.includes(x.key)).map((x) => x.label).join("; ") || "none"}`
    : "(no steps performed)";
  const full = st.examinerQuestions.map((q) => ({ id: q.id, question: q.question, answer: answers.find((x) => x.id === q.id)?.answer ?? "" }));
  const marks = await examinerMarks(userId, st, performedSummary, full);

  const qAwards = new Map<string, boolean>();
  const evidence = new Map<string, string>();
  for (const q of st.examinerQuestions) {
    const m = marks.questions.find((x) => x.id === q.id);
    const answer = normaliseForQuote(full.find((x) => x.id === q.id)!.answer);
    const ok = Boolean(m?.awarded && m.evidence.trim().length >= 3 && answer.includes(normaliseForQuote(m.evidence)));
    qAwards.set(q.id, ok);
    if (ok) evidence.set(q.id, m!.evidence);
  }
  const s = scoreAttempt(st, performed, qAwards, marks.global_rating);

  await db.transaction(async (tx) => {
    await tx.insert(osceScores).values([
      ...st.steps.map((x) => ({ attemptId, userId, itemId: `step:${x.key}`, awarded: performed.includes(x.key), evidence: null })),
      ...st.examinerQuestions.map((q) => ({ attemptId, userId, itemId: `question:${q.id}`, awarded: qAwards.get(q.id) ?? false, evidence: evidence.get(q.id) ?? null })),
    ]);
    for (const [i, f] of full.entries()) {
      await tx.insert(osceActions).values({ attemptId, userId, seq: actions.length + i, kind: "answer", input: f.id, output: f.answer });
    }
    await tx
      .update(osceAttempts)
      .set({
        status: "scored",
        endedAt: new Date(),
        score: s.score,
        rawScore: s.raw,
        sequenceScore: s.parts.sequence,
        globalRating: marks.global_rating,
        examinerComment: JSON.stringify({ comment: marks.comment, wentWell: marks.went_well, improve: marks.improve }),
      })
      .where(eq(osceAttempts.id, attemptId));
    await tx.insert(xpTransactions).values({ userId, amount: 30 + Math.round(90 * s.score), reason: "osce_station", refType: "osce_attempt", refId: attemptId });
  });
  return { score: s.score };
}

export async function getAttemptResult(userId: string, attemptId: string) {
  const { a, st } = await loadOwned(userId, attemptId);
  if (a.status !== "scored") return null;
  const scores = await db.select().from(osceScores).where(eq(osceScores.attemptId, attemptId));
  const actions = await actionsOf(attemptId);
  const performed = performedSteps(actions);
  const answers = actions.filter((x) => x.kind === "answer");
  const by = new Map(scores.map((x) => [x.itemId, x]));
  const ex = a.examinerComment ? (JSON.parse(a.examinerComment) as { comment: string; wentWell: string[]; improve: string[] }) : null;
  const ideal = st.steps.slice().sort((x, y) => x.order - y.order);
  return {
    title: st.title,
    slug: st.slug,
    score: a.score ?? 0,
    sequence: a.sequenceScore ?? 0,
    globalRating: a.globalRating ?? 1,
    durationMin: a.endedAt ? Math.max(1, Math.round((a.endedAt.getTime() - a.startedAt.getTime()) / 60000)) : null,
    examiner: ex,
    steps: ideal.map((x) => ({ label: x.label, done: by.get(`step:${x.key}`)?.awarded ?? false, critical: Boolean(x.critical), yourPosition: performed.indexOf(x.key) + 1 || null })),
    questions: st.examinerQuestions.map((q) => ({
      question: q.question,
      awarded: by.get(`question:${q.id}`)?.awarded ?? false,
      evidence: by.get(`question:${q.id}`)?.evidence ?? null,
      answer: answers.find((x) => x.input === q.id)?.output ?? "",
      criterion: q.criterion,
    })),
    missedCritical: st.steps.filter((x) => x.critical && !performed.includes(x.key)).map((x) => x.label),
    answerKey: st.answerKey,
    idealSequence: st.idealSequence,
  };
}
