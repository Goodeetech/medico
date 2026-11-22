import "server-only";
import { and, asc, desc, eq, max } from "drizzle-orm";
import { judgeEncounter, mapQuestion, patientReply } from "@/server/clinical/ai";
import { CASES, getCase } from "@/server/clinical/cases";
import { allowedFacts, awardDeterministic, examine, investigate, primaryTurn, scoreEncounter, type EncounterLog, type TurnKind } from "@/server/clinical/engine";
import type { ClinicalCase, ExamSystem } from "@/server/clinical/types";
import { db } from "@/server/db/client";
import { clinicalActions, clinicalEncounters, encounterScores, xpTransactions } from "@/server/db/schema";

/** All functions take `userId` explicitly; nothing reads another user's encounters. */

export const EXAM_TIME_LIMIT_S = 15 * 60;

async function loadOwned(userId: string, encounterId: string) {
  const [enc] = await db
    .select()
    .from(clinicalEncounters)
    .where(and(eq(clinicalEncounters.id, encounterId), eq(clinicalEncounters.userId, userId)));
  if (!enc) throw new Error("Encounter not found");
  const c = getCase(enc.caseSlug);
  if (!c) throw new Error("Case no longer exists");
  return { enc, c };
}

async function actionsOf(encounterId: string) {
  return db.select().from(clinicalActions).where(eq(clinicalActions.encounterId, encounterId)).orderBy(asc(clinicalActions.seq));
}

async function appendAction(
  userId: string,
  encounterId: string,
  seq: number,
  a: { kind: "message" | "examine" | "investigate" | "submit"; input: string; output: string; turnKind?: string; revealed?: string[] },
) {
  await db.insert(clinicalActions).values({
    encounterId,
    userId,
    seq,
    kind: a.kind,
    input: a.input,
    output: a.output,
    turnKind: a.turnKind ?? null,
    revealedFactKeys: a.revealed ?? [],
  });
}

function assertActive(enc: typeof clinicalEncounters.$inferSelect) {
  if (enc.status !== "active") throw new Error("This encounter has ended");
}

/* ───────────── Case list ───────────── */

export async function listCasesWithBest(userId: string) {
  const best = await db
    .select({ slug: clinicalEncounters.caseSlug, best: max(clinicalEncounters.score) })
    .from(clinicalEncounters)
    .where(and(eq(clinicalEncounters.userId, userId), eq(clinicalEncounters.status, "scored")))
    .groupBy(clinicalEncounters.caseSlug);
  const bestBy = new Map(best.map((b) => [b.slug, b.best]));
  return CASES.map((c) => ({
    slug: c.slug,
    title: c.title,
    subject: c.subject,
    difficulty: c.difficulty,
    brief: c.brief,
    patient: `${c.patient.name}, ${c.patient.age}`,
    best: bestBy.get(c.slug) ?? null,
  }));
}

/* ───────────── Encounter lifecycle ───────────── */

export async function startEncounter(userId: string, slug: string, mode: "learning" | "exam") {
  const c = getCase(slug);
  if (!c) throw new Error("Unknown case");
  const [enc] = await db
    .insert(clinicalEncounters)
    .values({ userId, caseSlug: c.slug, caseVersion: c.version, mode, timeLimitS: mode === "exam" ? EXAM_TIME_LIMIT_S : null })
    .returning({ id: clinicalEncounters.id });
  // The patient's opening line starts the conversation.
  await appendAction(userId, enc.id, 0, { kind: "message", input: "", output: c.patient.opening, turnKind: "opening" });
  return enc.id;
}

export async function getEncounterView(userId: string, encounterId: string) {
  const { enc, c } = await loadOwned(userId, encounterId);
  const actions = await actionsOf(encounterId);
  return {
    id: enc.id,
    status: enc.status,
    mode: enc.mode,
    startedAt: enc.startedAt.toISOString(),
    timeLimitS: enc.timeLimitS,
    case: { slug: c.slug, title: c.title, setting: c.setting, brief: c.brief, patient: { name: c.patient.name, age: c.patient.age, sex: c.patient.sex, occupation: c.patient.occupation } },
    actions: actions.map((a) => ({ seq: a.seq, kind: a.kind, input: a.input, output: a.output })),
  };
}

export async function sendMessage(userId: string, encounterId: string, text: string) {
  const { enc, c } = await loadOwned(userId, encounterId);
  assertActive(enc);
  const actions = await actionsOf(encounterId);
  const revealed = new Set(actions.flatMap((a) => a.revealedFactKeys));
  const lastPatient = [...actions].reverse().find((a) => a.kind === "message")?.output ?? null;

  const mapped = await mapQuestion(userId, c, text, lastPatient);
  const turn = primaryTurn(mapped.turns);
  const allowed = allowedFacts(c, turn, mapped.fact_keys, revealed);
  const history = actions
    .filter((a) => a.kind === "message")
    .flatMap((a) => [
      ...(a.input ? [{ role: "student" as const, text: a.input }] : []),
      { role: "patient" as const, text: a.output },
    ]);
  const reply = await patientReply(userId, c, text, turn, allowed, history);

  await appendAction(userId, encounterId, actions.length, {
    kind: "message",
    input: text,
    output: reply,
    turnKind: mapped.turns.join(","),
    revealed: allowed.map((f) => f.key),
  });
  return { reply };
}

export async function examineSystem(userId: string, encounterId: string, system: ExamSystem) {
  const { enc, c } = await loadOwned(userId, encounterId);
  assertActive(enc);
  const findings = examine(c, system);
  const output = findings.map((f) => f.finding).join("\n");
  const actions = await actionsOf(encounterId);
  await appendAction(userId, encounterId, actions.length, { kind: "examine", input: system, output });
  return { findings };
}

export async function requestInvestigation(userId: string, encounterId: string, code: string) {
  const { enc, c } = await loadOwned(userId, encounterId);
  assertActive(enc);
  const r = investigate(c, code);
  if (!r) throw new Error("Unknown investigation");
  const actions = await actionsOf(encounterId);
  await appendAction(userId, encounterId, actions.length, { kind: "investigate", input: code, output: r.result });
  return r;
}

/**
 * Normalise for quote checking: letters and digits only, single spaces. The examiner must quote the
 * student's words, but small punctuation differences (brackets, dashes, full stops) shouldn't void it.
 */
export const normaliseForQuote = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const norm = normaliseForQuote;

export async function submitEncounter(userId: string, encounterId: string, diagnosis: string, plan: string) {
  const { enc, c } = await loadOwned(userId, encounterId);
  assertActive(enc);
  const actions = await actionsOf(encounterId);

  const log: EncounterLog = {
    revealedFacts: new Set(actions.flatMap((a) => a.revealedFactKeys)),
    examined: new Set(actions.filter((a) => a.kind === "examine").map((a) => a.input as ExamSystem)),
    investigations: new Set(actions.filter((a) => a.kind === "investigate").map((a) => a.input)),
    turns: new Set(actions.flatMap((a) => (a.turnKind ? a.turnKind.split(",") : [])) as TurnKind[]),
  };

  const awarded = new Map<string, boolean>();
  const evidence = new Map<string, string>();
  for (const item of c.rubric) {
    const a = awardDeterministic(item, log);
    if (a !== null) awarded.set(item.id, a);
  }

  const judged = c.rubric.filter((i) => i.match.type === "judged");
  const studentText = actions
    .filter((a) => a.kind === "message" && a.input)
    .map((a) => `Student: ${a.input}`)
    .join("\n");
  const judgement = await judgeEncounter(userId, c, judged, studentText, diagnosis, plan);
  const haystack = norm(`${studentText}\n${diagnosis}\n${plan}`);
  for (const item of judged) {
    const j = judgement.items.find((x) => x.id === item.id);
    // An award only counts with a verbatim quote of the student's own words.
    const ok = Boolean(j?.awarded && j.evidence.trim().length >= 3 && haystack.includes(norm(j.evidence)));
    awarded.set(item.id, ok);
    if (ok) evidence.set(item.id, j!.evidence);
  }

  const s = scoreEncounter(c.rubric, awarded);
  const summary = JSON.stringify({ summary: judgement.summary, wentWell: judgement.went_well, improve: judgement.improve });

  await db.transaction(async (tx) => {
    await tx.insert(encounterScores).values(
      c.rubric.map((i) => ({ encounterId, userId, rubricItemId: i.id, awarded: awarded.get(i.id) ?? false, evidence: evidence.get(i.id) ?? null })),
    );
    await tx
      .update(clinicalEncounters)
      .set({ status: "scored", endedAt: new Date(), diagnosis, plan, score: s.score, rawScore: s.raw, judgeSummary: summary })
      .where(eq(clinicalEncounters.id, encounterId));
    await tx.insert(clinicalActions).values({ encounterId, userId, seq: actions.length, kind: "submit", input: diagnosis, output: plan });
    // Completing a case earns XP scaled by performance (a case is worth more than a quiz).
    await tx.insert(xpTransactions).values({ userId, amount: 40 + Math.round(110 * s.score), reason: "clinical_case", refType: "clinical_encounter", refId: encounterId });
  });
  return { score: s.score };
}

/* ───────────── Result ───────────── */

export async function getEncounterResult(userId: string, encounterId: string) {
  const { enc, c } = await loadOwned(userId, encounterId);
  if (enc.status !== "scored") return null;
  const scores = await db.select().from(encounterScores).where(eq(encounterScores.encounterId, encounterId));
  const awarded = new Map(scores.map((s) => [s.rubricItemId, s.awarded]));
  const s = scoreEncounter(c.rubric, awarded);
  const actions = await actionsOf(encounterId);
  const revealed = new Set(actions.flatMap((a) => a.revealedFactKeys));
  const judge = enc.judgeSummary ? (JSON.parse(enc.judgeSummary) as { summary: string; wentWell: string[]; improve: string[] }) : null;

  return {
    caseTitle: c.title,
    caseSlug: c.slug,
    score: enc.score ?? 0,
    rawScore: enc.rawScore ?? 0,
    durationMin: enc.endedAt ? Math.max(1, Math.round((enc.endedAt.getTime() - enc.startedAt.getTime()) / 60000)) : null,
    domains: [...s.domains.entries()].map(([domain, d]) => ({ domain, pct: d.total ? d.got / d.total : 0 })),
    dangerous: s.missedCritical.map((i) => i.text),
    missedQuestions: c.facts.filter((f) => f.why && !revealed.has(f.key)).map((f) => ({ label: f.label, why: f.why!, redFlag: Boolean(f.redFlag) })),
    items: c.rubric.map((i) => ({ text: i.text, domain: i.domain, awarded: awarded.get(i.id) ?? false, critical: Boolean(i.critical), evidence: scores.find((x) => x.rubricItemId === i.id)?.evidence ?? null })),
    judge,
    studentDiagnosis: enc.diagnosis,
    answers: c.answers,
  };
}

export async function listRecentEncounters(userId: string, limit = 5) {
  return db
    .select({ id: clinicalEncounters.id, slug: clinicalEncounters.caseSlug, score: clinicalEncounters.score, status: clinicalEncounters.status, startedAt: clinicalEncounters.startedAt })
    .from(clinicalEncounters)
    .where(eq(clinicalEncounters.userId, userId))
    .orderBy(desc(clinicalEncounters.startedAt))
    .limit(limit);
}

export type { ClinicalCase };
