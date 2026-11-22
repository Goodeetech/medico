# MEDICO — Architecture & Delivery Plan

> Status: **Draft for approval** · Prepared 2026-11-20 · Nothing has been built yet.
> The repository was empty when this was written (no existing code to preserve).
> Prices and library versions were checked on 2026-11-20 and should be re-checked at sign-up.

---

## 0. Summary of the key choices

| Area | Recommendation | Why |
|---|---|---|
| App | **Next.js 16 (App Router) + TypeScript**, one modular monolith | One deployable, server actions + route handlers are enough for a personal MVP. No microservices. |
| UI | Tailwind CSS v4, shadcn/ui (Radix), Lucide, Framer Motion (sparingly) | Accessible primitives you own the code for; easy to make premium. |
| Client state | TanStack Query (server data) + Zustand (session/timer/UI state) | As requested; each has a clear job. |
| PWA / offline | Serwist (service worker) + IndexedDB (Dexie) | Offline due-flashcards and downloaded lessons, sync on reconnect. |
| Database | **Supabase Postgres** + **pgvector** | One database for app data *and* vectors — no duplicate infra. |
| DB access | **Drizzle ORM** + SQL migrations, **RLS on every user table** | See §1.4 — Prisma bypasses RLS; Drizzle lets us keep RLS as a second wall. |
| Auth | Supabase Auth (email magic link / OTP; Google optional) | Built in, free, multi-user-ready. |
| Files | **Cloudflare R2** for PDFs/slides/images | Textbooks are 50–300 MB each; R2 has 10 GB free and zero egress. |
| AI | **Vercel AI SDK** (`ai` v7) with `@ai-sdk/openai` (**D4: OpenAI, chosen 2026-11-20**) | Provider-independent streaming, tool calls and structured output without a hand-rolled abstraction. Switching provider later is a config change. |
| Models | Three OpenAI tiers: **reasoning** (teaching, grading, assessment), **standard** (patient simulator, generation), **small** (classification, routing). Exact model IDs are picked from what the account can access at build time and live in one config file | Expensive where judgement matters, cheap where it doesn't. A model is never treated as a source of truth. |
| Embeddings | **OpenAI `text-embedding-3-small`** (1536-dim) | Same provider and key as the models, so one bill and one secret. Cost is trivial (§11). |
| Retrieval | Hybrid: pgvector HNSW + Postgres full-text, fused with RRF, optional rerank | Medical terms (drug names, eponyms) need keyword match as well as semantic match. |
| Spaced repetition | **ts-fsrs 6.x** (FSRS-6, default parameters) | Established, well-tested; no home-made algorithm. |
| Background jobs | Postgres job table + worker; large textbooks ingested by a **local CLI** | Ingestion must not run inside a web request (§4.3). |
| Hosting | **Vercel** to start (decision D2) | Simplest Next.js hosting; Cloudflare Workers via OpenNext is the alternative. |
| Postponed | Vectorize, Workers, AI Gateway, voice, FSRS parameter optimiser, multi-tenant admin | Add when there is a measured need. |

---

## 1. Technical architecture

### 1.1 Shape of the system

```
 ┌──────────────────────────── Next.js app (Vercel) ─────────────────────────────┐
 │  UI (RSC + client components, PWA shell, service worker)                      │
 │     │ server actions / route handlers (streaming)                             │
 │  ┌──▼───────────────────────── src/server ─────────────────────────────────┐  │
 │  │ learning/   FSRS, mastery, planner, session composer  (pure TS, no I/O)  │  │
 │  │ ai/         model router, prompts, budget guard, verifier               │  │
 │  │ rag/        retrieve, fuse, rerank, cite                                │  │
 │  │ ingest/     extract → clean → chunk → embed (job handlers)              │  │
 │  │ clinical/   case engine, disclosure tracker, scorer                     │  │
 │  │ osce/       station runner, rubric scorer                               │  │
 │  │ gamify/     XP ledger, streaks, achievements                            │  │
 │  │ db/         Drizzle schema, repositories (always user-scoped)           │  │
 │  └──────────────────────────────────────────────────────────────────────────┘  │
 └──────┬─────────────────┬───────────────────┬──────────────────┬───────────────┘
        │                 │                   │                  │
   Supabase Postgres   Supabase Auth     Cloudflare R2      OpenAI API (models + embeddings)
   (+pgvector, RLS)    (JWT sessions)    (S3 API, signed URLs)
                                              ▲
                          local CLI `pnpm ingest <book.pdf>` (for large textbooks)
```

**Rule:** the learning engine (`src/server/learning`) is pure functions over plain data. It has no database or network calls, so it is fully unit-testable and can also run in the browser for offline review.

### 1.2 Repository layout (proposed)

```
medico/
  docs/                    architecture, ADRs, content-review process
  drizzle/                 SQL migrations (generated + hand-written RLS/policies)
  evals/                   medical evaluation set + runner (manual, costs money)
  scripts/                 ingest CLI, seed, backup
  src/
    app/                   routes: (app)/home, learn, review, clinical, osce, tutor, progress, library
    components/            ui/ (shadcn), learning/, clinical/, charts/
    server/                see 1.1
    lib/                   shared types, zod schemas, utils
    offline/               Dexie db, sync queue
  tests/                   unit (vitest), integration (vitest + test DB), e2e (Playwright)
```

### 1.3 Request flows that matter

- **Answering a review item:** the client grades (or the server grades free text) → `review_logs` row appended → FSRS computes the new card state → mastery recomputed for the affected topic (cheap, incremental) → XP ledger entry. Everything happens in one transaction.
- **Tutor message:** auth → budget guard → context builder (learner state + retrieval) → streamed model response with citation markers → high-risk verifier (when triggered) → persisted with the cited chunk IDs.
- **Upload slides:** file goes straight to R2 via a presigned URL → `documents` row (status `uploaded`) → job enqueued → worker extracts/chunks/embeds → status `ready` → the "Slides to Mastery" generators run as follow-up jobs.

### 1.4 Data access & security decision (needs approval — D1)

Prisma and Drizzle both connect as a privileged Postgres role, which **bypasses Supabase row-level security**. Recommended approach:

1. All reads and writes go through server-side **repositories** that require a `userId` argument (enforced by types; no unscoped query helpers exported).
2. **RLS stays enabled** on every user-owned table with `owner_id = auth.uid()` policies. That protects anything accessed with the browser Supabase client (auth, and later realtime) and protects us if a privileged key ever leaks into the client.
3. Integration tests assert that user A cannot read user B's rows through any repository.

Drizzle is chosen over Prisma because it writes SQL-shaped queries, supports pgvector and full-text natively, declares RLS policies in schema, and has no binary engine (lighter cold starts).

---

## 2. Database schema

Conventions: `uuid` primary keys, `created_at`/`updated_at` on every table, `owner_id uuid null` on content tables (**null = shared catalogue content; set = user-private content**). That one column is what makes the system multi-user later without a rewrite. Nothing important lives in a giant JSON blob. JSONB is used only for genuinely variable structures (a case script's free-form narrative, a rubric item's matching hints), and always behind a Zod schema.

### 2.1 Identity & settings
| Table | Key columns |
|---|---|
| `users` | Supabase `auth.users` (managed) |
| `user_profiles` | `user_id PK/FK`, display_name, institution, country (`NG`), timezone, daily_goal_minutes, theme, ai_monthly_budget_usd |
| `user_postings` | user_id, posting_id, status (`completed`/`current`/`upcoming`), start_date, end_date, priority_weight |
| `exams` | user_id, title, subject_id, date, kind (`posting_end`/`final_mb`/`osce`/`mock`) |

### 2.2 Curriculum (modular — add postings and topics without code changes)
| Table | Key columns |
|---|---|
| `subjects` | name (Medicine, Surgery, Community Medicine, Paediatrics, O&G, …), slug, is_major |
| `postings` | subject_id, name ("Medicine I", "Surgery II"), sequence |
| `specialties` | subject_id, name (Cardiology, Urology, Epidemiology, …) |
| `systems` | name (Cardiovascular, Renal, …) — cross-cutting |
| `topics` | specialty_id, system_id null, title, slug, summary, difficulty (1–5), lesson_template (`clinical`/`pharmacology`/`radiology`/`community`/`skills`), is_sample, owner_id |
| `posting_topics` | posting_id, topic_id (many-to-many: dermatology appears in Medicine *and* as its own posting) |
| `subtopics` | topic_id, title, sequence |
| `topic_relations` | from_topic_id, to_topic_id, kind (`prerequisite`/`related`/`contrast`/`complication_of`), strength — **drives interleaving and prerequisite gating** |
| `learning_objectives` | topic_id, subtopic_id null, text, bloom_level, source_document_id null |

### 2.3 Content & provenance
| Table | Key columns |
|---|---|
| `lessons` | topic_id, owner_id, version, status (trust state, §2.8), generated_by_model null |
| `lesson_sections` | lesson_id, kind (definition, pathophysiology, management, …), sequence, body_md, risk_level (`normal`/`high`) |
| `knowledge_points` | topic_id, subtopic_id, statement (atomic fact/concept), tier_hint — the unit that items test |
| `flashcards` | knowledge_point_id, front, back, card_type (basic/cloze/image-occlusion), status, owner_id |
| `questions` | knowledge_point_id null, topic_id, type (`mcq`/`saq`/`cloze`/`mechanism`/`compare`/`vignette`/`management`), tier (1 recall · 2 understanding · 3 application), stem, explanation, difficulty, status, owner_id |
| `question_options` | question_id, label, text, is_correct, rationale, misconception_tag null |
| `source_references` | (polymorphic link) target_type (`lesson_section`/`question`/`flashcard`/`case`/`message`), target_id, chunk_id, support (`supports`/`contradicts`/`context`) |
| `content_reviews` | target_type, target_id, reviewer_id, verdict, notes, reviewed_at |

### 2.4 Documents & RAG
| Table | Key columns |
|---|---|
| `documents` | owner_id, kind (`textbook`/`guideline`/`slides`/`notes`/`handout`/`past_questions`/`image`), title, edition, publisher, publication_year, guideline_body, jurisdiction (`NG`/`WHO`/`UK`/…), authority_rank (1 guideline … 4 personal notes), licence_note, user_confirmed_authorised (bool), r2_key, sha256, page_count, status (`uploaded`/`processing`/`ready`/`failed`), error |
| `document_pages` | document_id, pdf_page_index, printed_page_label null, has_images, ocr_used, text_r2_key (full page text lives in R2, not Postgres, to save database space) |
| `document_chunks` | document_id, ordinal, heading_path (`Ch 12 › Heart failure › Management`), chapter, section, pdf_page_start, pdf_page_end, printed_page_start null, text, token_count, `embedding halfvec(1024)` (half-precision: half the storage, negligible quality loss), `tsv tsvector` |
| `document_assets` | document_id, pdf_page_index, r2_key, caption, kind (diagram/ECG/X-ray/photo) |
| `ingestion_jobs` | document_id, step, status, attempts, run_after, last_error, locked_at |
| `slide_claims` | document_id, chunk_id, claim_text, check_status (`supported`/`contradicted`/`not_found`/`unchecked`), evidence_chunk_ids |

Indexes: HNSW on `embedding` (cosine), GIN on `tsv`, btree on `(document_id, ordinal)`, plus `owner_id` everywhere.

**Page provenance detail:** PDF page index and the printed page number are usually different. We store both. A printed page is cited only when it was actually detected on the page; otherwise the citation says "PDF p. 412" or gives the chapter/section. That is how we avoid fabricated page numbers.

### 2.5 Learning engine
| Table | Key columns |
|---|---|
| `review_items` | user_id, item_type (`flashcard`/`question`), item_id — one per user per item (the FSRS card) |
| `review_states` | review_item_id PK, state (New/Learning/Review/Relearning), due, stability, difficulty, elapsed_days, scheduled_days, learning_steps, reps, lapses, last_review, first_learned_at, is_suspended, is_leech |
| `review_logs` | review_item_id, reviewed_at, rating (1–4), state_before, due_before, stability_before, difficulty_before, elapsed_days, scheduled_days, response_ms, confidence (1–3), was_correct, answer_text null, session_id — **append-only; the state can always be rebuilt from logs** |
| `question_attempts` | user_id, question_id, session_id, selected_option_id / answer_text, ai_grade null, ai_feedback null, was_correct, confidence, response_ms |
| `feynman_attempts` | user_id, topic_id, explanation_text, scores per criterion, missing_points[], misconceptions[], model, chunk refs |
| `misconceptions` | user_id, topic_id, knowledge_point_id, description, evidence_count, status (`active`/`retaught`/`resolved`) |
| `mastery_records` | user_id, topic_id, recall, understanding, application, academic_mastery, clinical_competence, coverage, academic_label, clinical_label, computed_at |
| `mastery_snapshots` | same columns + date (daily history for charts) |
| `learning_sessions` | user_id, planned_minutes, mode, status (`active`/`paused`/`done`), current_step, started_at, ended_at, summary_md |
| `session_activities` | session_id, sequence, kind (`recap`/`review`/`new_learning`/`immediate_test`/`case`/`cumulative`/`summary`), target refs, status, est_minutes |
| `daily_learning_plans` | user_id, date, available_minutes, plan (ordered activity refs), overrides, generated_at |
| `assessments` | user_id, kind (`weekly_cumulative`/`monthly`/`end_of_topic`/`custom`), scope, scheduled_for, completed_at, score |
| `assessment_items` | assessment_id, question_id, sequence |

### 2.6 Tutor
| Table | Key columns |
|---|---|
| `ai_conversations` | user_id, topic_id null, document_id null, mode (`tutor`/`feynman`/`reasoning`), title |
| `ai_messages` | conversation_id, role, content, model, grounding (`grounded`/`partially_grounded`/`unverified`), risk_flags[], input_tokens, output_tokens, cost_usd |
| `ai_message_citations` | message_id, chunk_id, marker (`S1`), quoted_span |
| `ai_usage` | user_id, feature, model, tokens in/out/cached, cost_usd, created_at (drives the budget guard) |

### 2.7 Clinical & OSCE
| Table | Key columns |
|---|---|
| `clinical_cases` | title, subject_id, specialty_id, presenting_complaint, difficulty, competencies[], setting (`NG_teaching_hospital`/`primary_care`/`ED`), status, owner_id, version |
| `case_facts` | case_id, category (hpc/pmh/drugs/allergy/fhx/shx/ros/ice), fact_key, patient_wording, disclosure (`volunteered`/`on_open_question`/`on_specific_question`), is_red_flag, is_key |
| `case_exam_findings` | case_id, system, manoeuvre, finding_text, is_abnormal |
| `case_investigations` | case_id, investigation_code, result_text, values (JSON numeric+units+ref range), turnaround_note, asset_id null |
| `case_answers` | case_id, final_diagnosis, differentials (ranked), critical_actions[], dangerous_misses[], ideal_approach_md |
| `rubrics` | kind (`clinical`/`osce`), name, version, global_scale |
| `rubric_items` | rubric_id, domain, text, weight, is_critical, match_type (`fact_elicited`/`exam_performed`/`investigation_requested`/`llm_judged`/`sequence`), match_ref |
| `clinical_encounters` | user_id, case_id, rubric_id, mode (`learning`/`exam`/`challenge`), time_limit_s, started_at, ended_at, status |
| `clinical_actions` | encounter_id, seq, at, kind (`message`/`examine`/`investigate`/`diagnose`/`plan`), payload, resolved_refs (fact/finding/investigation IDs revealed) |
| `clinical_findings_revealed` | encounter_id, ref_type, ref_id, revealed_at |
| `encounter_scores` | encounter_id, rubric_item_id, awarded, evidence_quote, judge_model |
| `osce_stations` | title, category (examination/history/communication/data_interpretation/procedure/community), instructions, candidate_task, duration_s, reading_time_s, rubric_id, examiner_script, findings_bundle, status |
| `osce_attempts` | user_id, station_id, mode, started_at, ended_at, transcript |
| `osce_assessment_results` | attempt_id, rubric_item_id, awarded, evidence_quote, step_order_index |
| `osce_global_ratings` | attempt_id, global_score (1–5), examiner_comment |

### 2.8 Gamification
| Table | Key columns |
|---|---|
| `xp_transactions` | user_id, amount, reason, ref_type, ref_id, created_at — **ledger, never a mutable counter** |
| `streak_days` | user_id, date, meaningful_minutes, qualified (bool), freeze_used |
| `achievements` / `user_achievements` | code, name, criteria / user_id, achievement_id, earned_at |

### 2.9 Content trust states (applies to lessons, questions, flashcards, cases, stations)
`ai_draft` → `source_grounded` → `user_reviewed` → `expert_reviewed`, plus `flagged` and `retired`.
- The system can promote content **at most** to `source_grounded`. That happens only when an automated check links every key claim to a retrieved chunk that supports it.
- `user_reviewed` and `expert_reviewed` are set **only by a human action**. Nothing is ever marked "medically validated" automatically.
- `risk_level = high` content (doses, emergency algorithms, contraindications) shows a caution banner until it is `expert_reviewed`.

---

## 3. Learning engine (exact logic)

### 3.1 Units
- **Knowledge point**: an atomic thing to know ("Loop diuretics are first-line for congestion in acute HF").
- **Item**: a flashcard or question that tests one or more knowledge points, at a **tier**:
  - Tier 1, **recall**: flashcards, cloze, factual short answer.
  - Tier 2, **understanding**: mechanism, compare/contrast, "why" questions, Feynman criteria.
  - Tier 3, **application**: clinical vignettes, investigation choice, management decisions.
- Each user × item has one **FSRS card** (`review_states`).

### 3.2 FSRS configuration (ts-fsrs 6.x)
- Algorithm FSRS-6 with the library's **default weights** (`generatorParameters()` defaults).
- `request_retention = 0.90` (target 90% recall at due time); user-adjustable 0.85–0.95.
- `maximum_interval = 180 days` while in medical school. A 2-year interval is useless before finals. Can be revisited.
- `enable_fuzz = true` (spreads due dates so reviews don't pile up on one day).
- `enable_short_term = true` with learning steps `1m, 10m`, relearning step `10m`.
- **Personalised parameter optimisation is postponed** until there are ≥1,000 review logs. The logs are stored in full, so it can be run later with no data loss.

### 3.3 Turning an answer into an FSRS rating
Before seeing the answer the learner gives a **confidence** rating (1 guess · 2 unsure · 3 sure). This costs one tap and also powers calibration analytics.

| Outcome | Rating |
|---|---|
| Incorrect (any confidence) | **Again (1)** |
| Correct, confidence = guess, **or** response time > 2× the item's median | **Hard (2)** |
| Correct, confidence = unsure/sure | **Good (3)** |
| Correct, confidence = sure, response time < 0.6× median, item not lapsed in its last 3 reviews | **Easy (4)** |

Flashcards: the learner self-rates Again/Hard/Good/Easy (standard), and confidence is skipped. Free-text answers (SAQ/mechanism) are graded by the model against the answer key and its cited source: **correct / partially correct / incorrect**. Partially correct maps to Hard. The learner can dispute a grade, and a disputed grade is replaced by the learner's own rating and flagged for review.

### 3.4 Misconceptions and leeches ("repeatedly incorrect → teach it differently")
- An item becomes a **leech** when `lapses ≥ 4`, or when there are 3 lapses within 30 days. It is suspended from plain review.
- A **misconception** record is created or updated when the same distractor (with a `misconception_tag`) is chosen twice, or when free-text grading identifies the same wrong belief twice.
- Either trigger queues a **re-teach activity**. The tutor gets the misconception, the user's previous wrong answers and the explanations they have already seen, and must use a *different* approach: a mechanism-first explanation, a contrast table, a worked case or an analogy. It then generates 2 *sibling* items that test the same knowledge point from a different angle. The original item is unsuspended after the re-teach and the siblings are answered correctly once.

### 3.5 Mastery — two separate scores, computed from evidence
For a topic *T*, let `p_i = R_i(now + h)` be item *i*'s **predicted** FSRS retrievability at a horizon *h* (0–1), where `h = 7 days`, or `min(days_to_next_exam, 30 days)` when an exam is set. Using a horizon matters because retrievability is 1.0 at the moment of any review, even a failed one. Measured at `now + h`, a lapse (which collapses stability) scores low straight away, a well-consolidated item scores high, and every score still **decays automatically** if you stop revising. Items never reviewed contribute no evidence.

**Dimension scores** (tier 1 → Recall `Rc`, tier 2 → Understanding `Un`, tier 3 → Application `Ap`). Each uses Bayesian shrinkage so that thin evidence can't produce a high score:

```
D = ( Σ w_i · p_i  +  k · prior ) / ( Σ w_i + k )        prior = 0.30, k = 3
w_i = item difficulty weight (1.0 / 1.25 / 1.5 for easy / medium / hard)
coverage_T = knowledge points of T tested at least once / knowledge points of T
```

**Academic mastery**

```
AM = (0.30·Rc + 0.30·Un + 0.40·Ap) · min(1, coverage_T / 0.8)
```

Application is weighted highest on purpose: recall without application should not look like mastery.

**Clinical competence** (completely separate, and *not* derived from MCQs):

```
CC = Σ s_e · 2^(−age_e / 30d) / Σ 2^(−age_e / 30d)       over encounters + OSCE attempts tagged with T
s_e = rubric percentage for that attempt (critical-item fail caps s_e at 0.4)
CC is "insufficient evidence" until there are ≥ 2 attempts
```

**Labels**

| Academic label | Rule |
|---|---|
| Not started | no reviewed items |
| Learning | AM < 0.50 |
| Familiar | AM ≥ 0.50 |
| Proficient | AM ≥ 0.75 **and** Rc, Un, Ap each ≥ 0.60 |
| Mastered | AM ≥ 0.85 **and** every dimension ≥ 0.75 **and** coverage ≥ 0.8 **and** at least one *successful review after an interval ≥ 21 days* (proves long-term retention, not cramming) |

| Clinical label | Rule |
|---|---|
| Not assessed | < 2 attempts |
| Developing | CC < 0.55 |
| Competent | CC ≥ 0.70 and no critical fail in the last 2 attempts |
| Strong | CC ≥ 0.85 across ≥ 3 attempts with ≥ 2 different cases |

**Demotion is automatic.** Because `p_i` decays and is recomputed, a "Mastered" topic falls back to "Proficient" when you stop reviewing it or start lapsing. The UI shows that topic as *slipping*.

### 3.6 The "what you know" breakdown (§10 of the brief)
Computed per topic and shown on the Progress page:
- **Know well:** knowledge points whose items have `p ≥ 0.85` (same horizon-based `p` as §3.5) and stability ≥ 21 days.
- **Partially understand:** Rc ≥ 0.75 but Un < 0.6.
- **Keep forgetting:** items with lapses ≥ 2 **or** stability that is still < 7 days after ≥ 5 reviews.
- **Can't yet apply:** Rc ≥ 0.7 but Ap < 0.5. This is the heart-failure-vs-pulmonary-oedema case from the brief.
- **Needs clinical practice:** AM ≥ 0.7 but CC is insufficient or < 0.6.
- **Confidence calibration:** % correct at each confidence level. Over-confidence (sure but wrong > 20%) is called out explicitly, because in medicine that pattern is dangerous.

### 3.7 Daily planner — exact scoring
**Candidates** are (a) due review items, (b) topics with need, (c) clinical/OSCE practice, (d) scheduled assessments.

**Topic weight:**

```
posting_w  = 1.0 current posting · 0.9 upcoming final postings (Med/Surg/CM not yet completed; Final MB follows them directly) · 0.3 completed postings
exam_boost = 1 + 2 · e^(−days_to_exam / 14)        (for the exam's subject; an exam with no subject, e.g. Final MB, boosts every subject; 1 if no exam)
need       = 0.6 · (1 − AM) + 0.4 · (1 − CC_or_0.5)   (clinical part only for clinical topics)
gate       = 0 (topic is locked and its unmet prerequisite is scheduled instead) if any prerequisite is below learned_pending (§3.9), unless overridden; else 1
topic_priority = posting_w · exam_boost · need · gate
```

**Review item urgency:** `u_i = (0.90 − R_i(now))⁺ + 0.1·overdue_days/scheduled_days`, multiplied by its topic's `posting_w · exam_boost`. When the due queue exceeds capacity, the highest-urgency items are taken and the rest roll over. FSRS handles overdue cards correctly, so nothing is "lost".

**Maintenance floor:** at least **10% of review time** goes to completed postings (orthopaedics, ophthalmology, …), so old subjects never disappear, even in exam season.

**Interleaving:** new learning and cumulative blocks are drawn from a **topic cluster**: the current topic plus 2–5 neighbours reached by `topic_relations` edges (related, contrast, prerequisite, complication_of). Example: Heart failure → AKI (complication), Fluid management (related), Hypertension (related), ECG (related), Diabetic nephropathy (via AKI). Topics are never mixed at random.

**Session composer** (time budget → activity mix; estimates per activity: flashcard 0.25 min, MCQ 1.5, SAQ 2.5, lesson section 6–8, case 15–20, OSCE station 8–12):

| Available | Recap of yesterday | Due reviews | New learning + immediate test | Clinical | Cumulative + summary |
|---|---|---|---|---|---|
| 10 min | 2 min (3 retrieval Qs) | 6 min | — (only if nothing is due) | — | 2 min (weak-spot probe) |
| 30 min | 3 | 10 | 12 | — | 5 |
| 60 min | 4 | 15 | 20 | 15 (case or OSCE) | 6 |
| 90+ min | 5 | 20 | 30 | 25 | 10 |

Rules: if due reviews exceed 50% of the time budget, new learning shrinks first. If there is no clinical evidence for a topic with AM ≥ 0.7, a case is preferred over more MCQs. Every activity is a row in `session_activities`, so **pause/resume** simply means continuing from `current_step`. The **manual override** lets you pin topics, exclude topics, or "focus mode: Surgery only today". The planner respects these and still keeps the maintenance floor unless you switch that off too.

**Weekly / monthly cumulative tests:** generated every Sunday (25–40 Qs) and on the 1st of the month (60–80 Qs). Items are sampled across all studied topics, weighted toward older and "Mastered" topics, because the point is to prove mastery still holds. Difficulty rises over time: weekly tests are mostly tier 2–3, monthly tests mostly tier 3.

**Desirable difficulty:** when choosing new questions for a topic, the target tier is `1 if Rc < 0.6; 2 if Un < 0.6; else 3`, and difficulty is stepped up after 3 consecutive correct answers and down after 2 misses.

### 3.8 Yesterday's learning
This is a query, not AI: yesterday's `learning_sessions`, `session_activities`, `review_logs` (misses grouped by topic) and new `misconceptions`. A short model call (small model) turns those facts into the 3-sentence recap ("Yesterday we covered…"). It is given only those facts, so it cannot invent topics.

### 3.9 Mastery gates: you cannot skip understanding
Learning is **gated**, not just prioritised. Three nested gates, all hard by default:

1. **Section checkpoint (inside a lesson).** Every lesson section ends with 2 to 4 checkpoint questions, answered with the explanation hidden. At least one is a *why / mechanism* question (tier 2), so recognition alone never passes.
   - **Pass** = every checkpoint correct. The next section unlocks.
   - **Fail** = the section is re-taught a *different* way (the §3.4 re-teach machinery: mechanism-first, contrast table, worked case or analogy), followed by a fresh **sibling** checkpoint, never the same question, so memorising an answer can't pass.
   - After 3 failed cycles the section is marked **stuck** and the tutor opens a one-to-one dialogue on exactly that point. Retrying blindly is not possible.
2. **Topic exit gate.** A topic counts as *learned*, and unlocks the topics that build on it, only when:
   - every section checkpoint is passed;
   - a **teach-back** (Feynman) explanation in your own words scores ≥ 70% against the topic's criteria and retrieved sources, with **no critical misconception**;
   - at least one **application vignette** (tier 3) is answered correctly;
   - a **delayed check** (the first spaced review, at least 24 h later) is passed. Until then the topic shows as *Learned · retention check pending* (`learned_pending`).

   `learned_pending` **already unlocks dependent topics**, so a foundation and the topic built on it (renal physiology → AKI) can be studied in the same session. If the delayed check is then failed, the topic drops back to `in_progress`, its dependants get a *foundation slipping* flag, and the foundation is re-queued first in the next plan. Work already done on the dependants is kept.
3. **Prerequisite lock.** A topic is **locked** while any of its `prerequisite` topics is below `learned_pending`. A prerequisite that has **no playable content yet** does not lock anything (otherwise topics could be locked forever behind an empty lesson); it is shown as "recommended foundation" instead. The lock screen offers the missing foundation as a short lesson, so the path forward is always visible.

**Overrides are deliberate and recorded.** The brief also requires that you stay in control, so a lock can be bypassed, but only with a two-step "I understand the risk, continue" action (never a single tap). Each override is logged in `gate_overrides`, the topic is labelled *advanced without foundation*, and the skipped prerequisite goes to the top of the next day's plan. MEDICO never silently lets you move on.

**Passing a gate is not mastery.** "Learned" means you understood it once, under supervision of the checks. *Mastered* still requires §3.5: application ≥ 0.75 and a successful review after an interval of ≥ 21 days.

New tables: `lesson_sections` (lesson_id, seq, title, knowledge_point_ids), `section_progress` (user_id, section_id, status `locked`/`open`/`passed`/`stuck`, attempts, passed_at), `topic_progress` (user_id, topic_id, status `locked`/`available`/`in_progress`/`learned_pending`/`learned`, teach_back_score, vignette_passed_at, delayed_check_passed_at), `gate_overrides` (user_id, topic_id, gate, reason, created_at).

### 3.10 "Read with me": studying your own slides
Uploaded lecture slides become a guided study session, not a summary:

1. The deck is split into **study chunks**: 1 to 4 consecutive slides about one idea, using the extracted heading and bullet structure.
2. For each chunk, the slide is shown next to the tutor, which teaches it in order: plain English, then the proper medical explanation, the mechanism, the clinical link and the exam traps. Each key claim on the slide is cross-checked against your references (`slide_claims`), and a slide that disagrees with a guideline or textbook is flagged right there.
3. You can stop and ask about anything. That conversation is tied to the deck and page, so you can find it again later.
4. A **checkpoint** (§3.9 gate 1) must be passed before the next chunk opens.
5. At the end of the deck: a short deck exam (all three tiers) and a teach-back of the lecture's main idea. The questions and flashcards generated from it enter FSRS, each linked back to its slide page and supporting source.
6. Progress is saved per chunk, so you resume exactly where you stopped.

### 3.11 Data structures and algorithms
Each engine operation uses the structure that fits it. The engine stays pure TypeScript, so each one is unit-tested, including property tests (e.g. a topological order never places a topic before its prerequisite).

| Operation | Structure / algorithm | Cost |
|---|---|---|
| Find due reviews | B-tree index on `review_states (user_id, due)`; range scan `due ≤ now` | O(log n + k), no table scan |
| Fill a session within a time budget | Binary max-heap keyed on value per minute (urgency or topic priority ÷ estimated minutes); pop until the budget is spent (greedy knapsack approximation) | O(n + k log n) |
| Study order and prerequisite locks | Prerequisite edges form a DAG. Cycles are rejected when relations are added (DFS colouring); study order uses Kahn's topological sort | O(V + E) |
| "Are all prerequisites learned?" | Adjacency list of incoming prerequisite edges + a `Set` of learned topic IDs | O(in-degree) |
| Interleaving cluster | Breadth-first search to depth 2 over relation edges, scored by edge strength; top-k kept | Small, bounded |
| Weakest topics / top-N lists | Size-N heap (partial selection) | O(n log N) |
| Mastery after an answer | Incremental: only topics reachable through item → knowledge point → topic are recomputed | O(items in the topic) |
| Leech detection | Per-card sliding 30-day window of lapses | O(1) amortised |
| Source retrieval | pgvector HNSW (approximate nearest neighbour) + Postgres GIN full-text, fused by Reciprocal Rank Fusion | Sub-linear |
| Pause / resume | Ordered activity list with a `current_step` cursor | O(1) |
| In-memory lookups | `Map` / `Set` keyed by ID | O(1) |

### 3.12 Fun first: the habit loop
MEDICO exists so you **never have to go back and re-read slides**. Everything you have learned comes back to you as quick, satisfying rounds, so revising feels like playing, not studying. Rigour (§3.9) and fun are not in tension: the gates are *how* the game works, not walls in front of it.

**Small bites.** Nothing takes more than 2–5 minutes in one go. One card or question on screen at a time, big tap targets, swipe to answer flashcards. A useful session can be 5 minutes in a bus queue.

**A path, not a syllabus.** Each posting is drawn as a **learning path**: topics are levels, section checkpoints are short "level-up" rounds (2–4 questions, about a minute), and a topic's exit gate is its **boss round** (teach-back plus a patient case). Locked topics appear as the next levels on the map, with what unlocks them, so the way forward is always visible.

**Instant feedback, never punishment.**
- Every answer gets an immediate right/wrong with a one-line *why*, a satisfying animation and, on Android, a light haptic tap.
- A miss never costs XP, lives or progress. It triggers "let's look at it another way" and a fresh question. There are no hearts or energy bars that stop you learning.
- A **combo** counter rewards runs of correct answers.

**Daily pull, without guilt.**
- **Rapid round** on Home: 5 due questions in about 2 minutes, one tap to start.
- **Streak** of days with meaningful learning (at least one completed round), with **streak freezes** earned by consistency. Missing a day is recoverable and never shames you.
- One optional reminder per day at a time you choose (PWA push). Notifications are capped and never fake urgency.
- **Patient of the day:** a short story-style clinical case.

**Rewards that track real learning.**
- XP is a ledger (§2.8) weighted by evidence: a correct answer after a long interval is worth more than one five minutes after reading; boss rounds and cases are worth most. Opening the app earns nothing.
- Levels (Medical Student → Junior Clinician → Clinical Thinker → Diagnostic Strategist → Clinical Mastery) and achievements are motivational labels only. **Mastery and competence scores (§3.5) stay separate** and are never inflated by XP.
- A **weekly recap card** shows topics unlocked, mastered and slipping, and your best streak.

**No dark patterns.** No loot boxes, no paid boosts, no artificial scarcity. The aim is that you *want* to open MEDICO because each visit visibly makes you better.

---

## 4. AI tutor and RAG

### 4.1 Model routing (configurable in one file)
| Task | Default model | Notes |
|---|---|---|
| Tutor explanations, clinical reasoning coach, Feynman grading, case & OSCE final assessment, high-risk verifier | **OpenAI reasoning tier** (higher reasoning effort for assessment) | Judgement-heavy. |
| Patient simulator voice, examiner voice, lesson/question generation drafts, slide extraction (vision) | **OpenAI standard tier** | High volume, needs consistency. |
| Intent classification, disclosure mapping, risk detection, recaps, titles | **OpenAI small tier** | Cheap and fast. |
| Embeddings | OpenAI `text-embedding-3-small` (1536-dim; `halfvec` storage) | Same provider as the models. |

All model IDs live in `src/server/ai/models.ts`. Swapping a provider means changing that file plus one AI SDK provider package. Server-side refusal fallbacks are enabled where the provider supports them. A **budget guard** reads `ai_usage` and blocks or downgrades requests once the monthly ceiling you choose is reached.

### 4.2 Tutor context builder
Each tutor turn is assembled so that everything before the newest message is a **stable, cacheable prefix**:
1. **System prompt** (stable): teaching protocol (identify the goal → simple English → proper explanation → mechanism → clinical link → example → exam traps → check question), grounding rules, safety rules, citation format.
2. **Learner card**, snapshotted once per conversation: current posting, completed postings, and for the topic in focus: academic/clinical labels, dimension scores, active misconceptions, how many times it has been studied, and which explanation styles were already used. Updates during the conversation are *appended* as a mid-conversation system message, never edited in place. *This is what lets the tutor say "You've studied heart failure three times and still struggle with management, so let's work through it as a case instead."*
3. **Conversation history** (earlier turns, including the passages that were attached to them; compacted when it gets long).
4. **Newest user message + this turn's retrieved passages**: 6–10 chunks, each tagged `[S1]…[Sn]` with title, edition, chapter/section and page provenance. Attaching them here keeps 1–3 cached.

Tools available to the tutor: `search_library(query, filters)` for a second retrieval pass, `get_topic_state(topic)`, `propose_flashcards(...)` (you accept or reject; nothing is auto-added), and `quiz_me(topic, tier)`.

### 4.3 Ingestion pipeline
```
upload → R2 (presigned PUT, sha256 dedupe) → documents row
  → extract   text per page (unpdf / pdf.js); if a page has < 50 chars, render it and OCR it
               slides: page images sent to the standard model (vision) to capture diagrams, tables and bullet hierarchy
  → clean     de-hyphenate, drop running headers/footers, detect printed page labels, detect headings
  → chunk     structure-aware: split on headings, then ~500–800 tokens with ~80 overlap; never split tables
  → metadata  heading_path, chapter, section, pages, authority_rank, jurisdiction, edition, year
  → embed     OpenAI embeddings, batched; tsvector built in Postgres
  → index     HNSW (pgvector) + GIN (full-text)
  → ready     → (slides only) Slides-to-Mastery generation jobs
```
- **Slides and notes (≤ ~150 pages):** processed in-app by a job worker (a Vercel cron route that claims jobs from `ingestion_jobs` with `FOR UPDATE SKIP LOCKED`, processing in time-boxed batches).
- **Textbooks (1,000–4,000 pages):** too heavy for serverless functions. They are processed by a **local CLI** (`pnpm ingest ./harrison.pdf --edition 21 --year 2022`) on your laptop, which writes to the same database and R2. This is free, has no time limits, and suits a personal app. It can become a hosted worker later.
- **Authorisation gate:** every upload requires ticking "I am authorised to use this material". Documents are always `owner_id`-private, and the app **never serves full pages of a textbook to anyone except its owner**.

### 4.4 Retrieval
1. Query rewriting (small model): expand abbreviations (e.g. "HFrEF", "DKA") and produce 1–3 search queries.
2. Hybrid search: top 30 by vector cosine + top 30 by `ts_rank`, fused by **Reciprocal Rank Fusion** (k = 60).
3. Filters: owner/shared, subject, `authority_rank`, jurisdiction, and recency for guidelines.
4. Optional rerank (a reranker model) to the top 8. This is enabled once the eval set shows it helps.
5. Source-hierarchy ordering in the prompt: guidelines first for management questions, textbooks first for mechanisms. Lecture slides are labelled "your lecturer's slides (curriculum expectation, not authority)".

### 4.5 Grounding, verification and conflicts
- **Grounding labels on every answer:** `grounded` (key claims cite passages), `partially grounded`, or `unverified — general knowledge, not found in your library`. The label is computed from the citations actually present, not from what the model says about itself.
- **No library, no pretence:** until textbooks or guidelines are ingested, most answers will honestly be labelled *unverified*. Day one can be seeded with openly available sources (WHO publications, Nigerian FMoH/NCDC national guidelines), checking each licence first.
- **High-risk pass:** the small model flags drafts that contain doses, emergency algorithms, contraindications or interactions. The reasoning model then checks each such claim against the retrieved passages and returns `supported / unsupported / contradicted`. Unsupported doses are **removed and replaced** with "I can't verify this dose from your sources — check the Nigerian Standard Treatment Guidelines, the BNF or your hospital protocol". They are never guessed.
- **Conflicts:** when retrieved passages from different sources disagree, the tutor must output a "Sources differ" block: what each source says, edition/year, the likely reason (older edition, different population, local vs international), and which applies to clinical decisions (current applicable guideline). A textbook statement older than a guideline covering the same point is flagged as possibly outdated.
- **Citations** use only `[S#]` markers that map to real chunk IDs. Any marker without a matching chunk is stripped before display, and a bibliography line is never written from model memory.

---

## 5. Clinical clerking simulator

### 5.1 Case script = hidden ground truth (structured, not free text)
Each case is stored in `clinical_cases` + `case_facts` + `case_exam_findings` + `case_investigations` + `case_answers` (§2.7). Every fact has a **disclosure rule** (volunteered / revealed on an open question / revealed only on a specific question) and red-flag/key markers.

### 5.2 Runtime: deterministic core, LLM only for voice
```
student message ──► small model "disclosure mapper": which fact_keys does this question legitimately ask about?
                     (+ classifies: introduction, consent, open question, empathy, closing)
               ──► engine: apply disclosure rules → allowed facts for this turn → record in clinical_actions
               ──► standard model "patient voice": phrase ONLY the allowed facts, in character
                     (age, health literacy, Nigerian English/Pidgin style optional); may say "I don't know"
```
- The patient model never sees the diagnosis, the answers section or unrevealed facts. **It cannot leak what it doesn't have.**
- **Examination and investigation requests** are structured actions (picker + free text mapped to a catalogue). Findings and results come **straight from the case data**, not from the model, so they are consistent every time the case is replayed. A request the case doesn't script returns the case's "normal-by-default" value (if declared) or "not available at this hospital / result pending".
- **Modes:** Learning (no timer, a "hint" button that costs score), Exam (visible countdown timer, no hints, auto-submit at 0), Challenge (a ladder of cases with rising difficulty).
- **Flow stages** (introduction → consent → history → exam → investigations → differentials → diagnosis → plan) are tracked so the feedback can comment on sequence. You are never forced through them in a fixed order.

### 5.3 Scoring (rubric-driven; code computes the number)
- `fact_elicited`, `exam_performed`, `investigation_requested`: checked **deterministically** from `clinical_actions`.
- `llm_judged` items (differential quality, reasoning, management safety, communication): the reasoning model judges each rubric item separately against anchored criteria and **must quote evidence** from the transcript. An item with no evidence quote is not awarded.
- **Critical items** (e.g. "recognised sepsis and escalated", "checked glucose in reduced consciousness"): missing one caps the score and is shown as a *dangerous omission*.
- Total = Σ weight × awarded, computed in code. Domain scores use the brief's 10 domains.
- Feedback: score, per-domain bars, missed questions (with *why they matter*), missed findings, incorrect assumptions, what went well, and the ideal approach. "Repeat case" replays the same script; "Variant" changes non-key details.

### 5.3a As built (2026-11-22)
- **Models:** question mapper and patient voice use the `fast` tier (`gpt-5.4-mini`, chosen by a timing test: ~1.1 s per call); the examiner uses the `reasoning` tier. Measured cost of a full case: **≈ $0.013** (7 patient turns + 1 marking call).
- **Cases are versioned code** (`src/server/clinical/cases.ts`, validated by unit tests) while they are hand-curated; encounters reference them by slug + version. The case tables in §2.7 will be added when AI-generated cases arrive.
- A message can carry several turn types (e.g. introduction + consent); disclosure uses the most specific one.
- Judged awards require a verbatim quote of the student's words (checked in code, punctuation-insensitive).

### 5.4 Case supply
- **10–15 hand-curated seed cases** (common Nigerian presentations: e.g. severe malaria, sickle cell crisis, typhoid perforation, DKA, heart failure, stroke, acute abdomen, obstructed labour referral, snakebite, tuberculosis), reviewed before being marked `user_reviewed`.
- **AI-generated cases:** the reasoning model writes a case script from a topic plus retrieved sources. A validator then checks vitals and lab values for physiological plausibility (ranges, internal consistency such as anion gap) and checks the schema. The case enters as `ai_draft` and is labelled so in the library.

---

## 6. OSCE module

- **Station** = instructions, candidate task, reading time, duration, findings bundle (what is revealed when each step is performed), examiner script (questions at the end), and its **own rubric**: the cardiovascular exam rubric ≠ thyroid rubric ≠ breaking-bad-news rubric.
- **Interaction:** you narrate what you do ("I'm inspecting the precordium…") by typing or by voice (browser speech recognition, optional — postponed to later polish). The examiner engine maps each narrated step to rubric steps (small model) and reveals the matching finding from the station's bundle ("You note a midline sternotomy scar"). In the final minute the examiner asks the scripted questions.
- **Scoring:** checklist items (preparation, introduction/consent, sequence, technique, findings identified, interpretation, communication, conclusion, safety/professionalism) are awarded with evidence quotes. **Sequence** is checked against the timestamp order of the key steps. The examiner gives a separate **global rating (1–5)**. Critical items include hand hygiene and consent.
- **After the attempt:** score, global rating, missed steps, the ideal sequence side by side with what you did, and history over time per station.
- **Data-interpretation stations** (ECG, X-ray, labs) use stored images from your authorised material, with a human-written answer key. No AI-generated medical images, ever.
- **Seed:** 8–10 high-yield stations first (CVS, respiratory, abdominal, cranial nerves, thyroid, history: chest pain, communication: consent, ECG basics, community medicine: outbreak investigation).

---

## 7. Clinical reasoning engine

This is a structured mode of the tutor, run over a case. It enforces the sequence: **presenting complaint → problem representation → differentials → prioritisation → investigations → interpretation → diagnosis → management → reassessment**.
- Each stage needs your input before the next one unlocks. You write a one-line problem representation, and the coach critiques it (semantic qualifiers present? key negatives?).
- For differentials you rank them and justify the ranking. The coach challenges weak reasoning ("What finding argues against PE here?").
- **Can't-miss check:** the case's `dangerous_misses` list is compared against your differential. A missing time-critical diagnosis is always raised.
- Investigation choices show pre-test → post-test reasoning (sensitivity/specificity/likelihood ratios), using values from your library where they exist and labelled unverified where they don't.
- Results feed Application (tier 3) and Clinical competence for the topics involved.

---

## 8. Mobile-first UI/UX structure

### 8.1 Navigation
- **Mobile bottom bar (5):** Home · Learn · Review · Clinical (Cases | OSCE | Reasoning tabs) · Tutor.
- **Progress** and **Library** are reached from Home cards and the avatar menu, so the bar keeps 5 thumb-sized targets.
- **Desktop sidebar (all 8):** Home, Learn, Revision, Clinical, OSCE, AI Tutor, Progress, Library.
- The tutor is also available as a **contextual sheet** inside any lesson or question ("Ask about this"), so it opens with that context and you don't lose your place.

### 8.2 Key screens
| Screen | Essentials |
|---|---|
| Home | Greeting + "What we learned yesterday" (3 lines, struggles listed); **one primary button: "Start today's session (≈ 25 min)"** with a time chip (10/30/60/custom); due count; small streak + XP line; continue-where-you-stopped card. Nothing more above the fold. |
| Session player | Full-screen, one activity at a time, progress bar along the top, pause/exit keeps state, end-of-session summary + what's scheduled next. |
| Question card | Stem → confidence tap → answer → feedback with explanation, source chips `[Davidson 24e · Ch 16]`, "Ask tutor", "Dispute". |
| Lesson reader | Serif reading font, 65–75 character line length, collapsible sections, inline recall checks every 2–3 sections, source chips, trust-state badge. |
| Clinical encounter | Chat-style patient panel, action bar (Examine / Investigate / Differential / Plan), visible timer, notes drawer, findings panel. |
| OSCE station | Reading-time screen → station screen with countdown ring → examiner questions → results. |
| Progress | Two headline rings: **Academic mastery** and **Clinical competence** (never combined), the know/partial/forgetting/can't-apply breakdown, subject heatmap, calibration chart, weekly consistency. |
| Library | Documents with processing status, slide decks → "Turn my slides into knowledge", source details (edition, year, authority). |

### 8.3 Visual system
- **Palette tokens:** deep navy `#0B1B33` (dark surface / primary text in light mode), teal `#0E9F9A` (primary action), subtle blue `#3B6FD8` (info/links), off-white `#F7F6F2` (light background), neutral greys; semantic success/warn/danger chosen to pass WCAG AA in both themes.
- **Type:** Inter (UI) + Source Serif 4 (lesson body); 16–17 px base on mobile and a 1.6 line height for reading.
- Calm motion (150–250 ms), skeleton loaders, designed empty states, haptic-like micro-feedback on correct/incorrect (colour + icon, never colour alone).
- **Light and dark mode** from day one (CSS variables). Tested at 360, 390, 414 px and tablet/desktop widths with Playwright.

### 8.4 Offline (PWA)
- The service worker caches the app shell and lessons you mark "download".
- **Due flashcards** for the next 3 days are mirrored to IndexedDB. Reviews done offline run the same ts-fsrs code locally and queue the `review_logs`. On reconnect the server replays the logs in time order and recomputes state. Logs are append-only, so there are no merge conflicts.
- **AI features are clearly unavailable offline.** No promise of offline AI.

---

## 9. Phased roadmap

Each phase ends with: run the app → test the key journeys (incl. mobile widths) → fix → review the architecture → update docs → **your sign-off** before the next phase.

| Phase | Builds | Done when |
|---|---|---|
| **1. Foundation** | Next.js + Tailwind + shadcn, design tokens, light/dark; Supabase project, Drizzle schema + migrations + RLS; auth (magic link); app shell (bottom nav / sidebar); curriculum hierarchy seeded for Medicine, Surgery, Community Medicine + previous postings (structure only); settings (postings, exam dates, daily minutes, AI budget); Home skeleton with real empty states; PWA manifest + service worker; CI (typecheck, lint, vitest, Playwright smoke) | You can sign in on your phone, install the app, browse the curriculum, set your postings/exams, and every visible button does something real. |
| **2. Learning engine** | FSRS integration + review logs; **mastery gates (§3.9) and the fun-first habit loop (§3.12): learning path map, level-up and boss rounds, rapid round, instant feedback, combo, XP ledger, levels, streaks with freezes, daily reminder**; question/flashcard players; confidence capture; mastery computation; planner + session composer (10/30/60) with pause/resume; yesterday's recap; AI tutor v1 (context-aware, *unverified* labelling until Phase 3); Feynman mode; **sample content for 4–6 topics** (e.g. heart failure, AKI, fluid management, shock, acute abdomen, hernia), clearly marked sample | You can do a genuinely useful daily session and see honest mastery numbers. |
| **3. Knowledge base** | R2 uploads; ingestion jobs + local textbook CLI; chunking, embeddings, hybrid retrieval; citations; grounding labels; high-risk verifier; conflict blocks; **Slides to Mastery** pipeline with slide/page traceability; retrieval eval set | Tutor answers cite your library; you can trace a generated question back to its slide and the reference that supports it. |
| **4. Clinical simulator** | Case schema + 10–15 curated cases; disclosure engine; patient voice; exam/investigation actions; timer modes; rubric scoring + feedback; history; reasoning coach | You can clerk a fictional patient end-to-end and get evidence-based, rubric-driven feedback. |
| **5. OSCE** | Station library (8–10), station-specific rubrics, examiner engine, sequence scoring, global rating, history | Timed stations scored by their own checklists. |
| **6. Intelligence & motivation** | Weekly/monthly cumulative exams; leech/misconception re-teach loop; full achievements set, weekly recap card; full analytics breakdown + calibration | Motivation features reward evidence of learning, not app opens. |
| **7. Hardening** | Offline flashcards + sync; accessibility audit; performance; security review; automated backups; multi-user readiness (invite flow, shared catalogue vs private content) | Ready for a second user. |

**Postponed on purpose:** Cloudflare Vectorize (pgvector is enough below several million chunks), Workers/Queues (only if ingestion outgrows the CLI + cron worker), AI Gateway (easy to add later through the AI SDK base URL), voice OSCE, FSRS parameter optimiser, image occlusion cards, multi-tenant administration, payments.

**Content strategy:** don't flood the app with AI content. Start with ~6 topics × (~30 flashcards + ~25 questions) and 10 cases, review them, measure retrieval and teaching quality, then grow topic by topic. 500 verified questions beat 5,000 unverified ones.

---

## 10. Testing & quality

- **Unit (Vitest):** FSRS rating mapping, mastery formulas (property tests: more correct evidence never lowers a score; an Again rating never raises any dimension score; time without review lowers it), planner allocation, disclosure rules, rubric scoring arithmetic, citation stripping.
- **Integration:** repositories against a local Supabase (Docker) or a test schema, including **cross-user isolation tests**; ingestion of a small fixture PDF with known page labels.
- **E2E (Playwright):** sign-in, daily session at 10 min, answer → schedule updated, slide upload → questions generated, clinical case run, OSCE timer; on mobile and desktop viewports.
- **AI evals (`evals/`, run manually because they cost money):** a curated set of about 60 items to start, covering correct facts, false premises, conflicting sources, missing evidence, outdated recommendations, wrong doses, ambiguous scenarios and citation hallucination. Expected *behaviours* (e.g. "refuses to state a dose without a source", "flags the conflict") are graded by rubric. Retrieval evals measure recall@k against hand-labelled question→chunk pairs.
- **What tests can't prove:** passing software tests does **not** establish medical accuracy. Medical content goes through the review states in §2.9, ideally with a resident or lecturer reviewing high-risk material.

---

## 11. Infrastructure & running costs (checked 2026-11-20; verify at sign-up)

### 11.1 Fixed / platform
| Service | Free tier | When you'd pay |
|---|---|---|
| Supabase | $0: 500 MB DB, **project pauses after ~7 days of inactivity**, no automatic backups | Pro **$25/month** (no pausing, daily backups, 8 GB DB). **Ingesting textbooks is what forces the upgrade:** at roughly 10–15 MB of chunks + vectors + indexes per 1,000 pages (with `halfvec`), about 10–15 large textbooks fill the free 500 MB. Slides and notes alone fit comfortably. |
| Cloudflare R2 | 10 GB-month storage, 1M writes, 10M reads, **free egress** | $0.015/GB-month beyond 10 GB (20 textbooks ≈ 3–5 GB → likely $0) |
| Vercel | Hobby $0 (personal, non-commercial) | Pro $20/month if it becomes a product |
| Backups | Nightly `pg_dump` → R2 via GitHub Actions: $0 | — |

### 11.2 Usage-based (AI) — assumptions × unit prices
> **Re-estimate before Phase 2.** The figures below were priced on the previous provider (Anthropic: reasoning tier $4 / $20, standard $2 / $10, small $0.10 / $0.50 per 1M tokens in/out; embeddings ≈ $0.06/M). D4 switched to OpenAI, whose current prices must be checked on its pricing page before the AI budget defaults are set. Expect the same order of magnitude.

| Activity | Assumed tokens | Model | ≈ Cost each |
|---|---|---|---|
| Tutor turn | 8k in (≈ 5k cached) + 0.8k out | reasoning model | **$0.02–0.05** |
| Free-text answer grading | 2k in + 0.3k out | standard model | $0.007 |
| Clinical encounter (30 turns + final assessment) | patient ~60k in / 6k out + assessment 15k / 3k | standard + reasoning | **$0.30–0.45** |
| OSCE station | ~25k in / 4k out | standard + reasoning | $0.15–0.25 |
| 60-slide deck → full mastery set | ~150k in / 40k out | standard (+ reasoning checks) | **$0.70–1.20** |
| Embedding a 1,500-page textbook | ~1.1M tokens | OpenAI embeddings | **≈ $0.07** |
| Embedding Harrison's (~4,000 pages) | ~3M tokens | OpenAI embeddings | ≈ $0.18 |

**Example months:**
- *Light:* 15 tutor turns/day, 2 cases/week, 4 decks/month → **≈ $15–25**
- *Moderate:* 30 turns/day, 1 case/day, 8 decks → **≈ $40–60**
- *Heavy (exam season):* 60 turns/day, 2 cases + 2 OSCE/day, 12 decks → **≈ $100–140**

Levers already in the design: prompt caching, routing simple work to the small and standard models, a monthly **hard budget ceiling** enforced by the app, and an option to run the tutor on the standard model by default (roughly halves tutor cost) with an "explain deeply" button that uses the reasoning model.

**Practical note for Nigeria:** these services bill in USD. Naira debit cards often hit international spending limits, so a domiciliary-account card or a reputable virtual dollar card may be needed. Prepaid OpenAI API credits make the AI spend predictable.

---

## 12. Medical safety commitments (built in, not bolted on)
1. Every simulation screen says **"Educational simulation — fictional patient"**.
2. Uploads show a warning: *do not upload identifiable patient records*. A PII heuristic (names + hospital numbers + dates) warns you before ingestion.
3. Grounding labels on every AI answer; unverifiable doses are withheld, never guessed.
4. Doses are always shown with units, route, frequency and patient-specific caveats (renal/hepatic function, pregnancy, paediatric weight-based dosing), with a pointer to local protocol.
5. Citations come only from retrieved chunks; no citation is ever generated from memory.
6. A verification layer runs for high-risk content (§4.5).
7. Trust states (§2.9): nothing is auto-marked validated.
8. A persistent footer in the tutor and clinical screens: *Learning aid — not a substitute for supervision, institutional protocols or clinical judgement.*

---

## 13. Risks & dependencies (to verify early, not assumed)

| Risk | Mitigation |
|---|---|
| **Vercel Hobby limits** on cron frequency and function duration. If Hobby crons are daily-only, a deck uploaded tonight would wait until tomorrow | Start processing as soon as the upload completes (`after()` / self-chaining time-boxed batches). Keep cron only as a sweeper for stuck jobs. Verify the limits in Phase 1. |
| **Structured output on the chosen OpenAI models** (rubric judges, disclosure mapper, verifier all depend on it) | Phase 2 spike: confirm `@ai-sdk/openai` structured output (JSON schema) works with the selected reasoning and small models, including which sampling parameters each model accepts. Fallback: the OpenAI SDK called directly behind the same `ai/` interface. |
| **Empty library on day one**: the tutor's answers will mostly be labelled *unverified* | Ingest open WHO/NCDC/FMoH guidelines in Phase 3 first, then your licensed textbooks. |
| **Scanned PDFs / poor OCR** corrupt chunks and page labels | Per-page quality check; low-confidence pages are flagged in the Library and excluded from grounding until fixed. |
| **AI-judge scoring drift** in cases and OSCE | Deterministic items wherever possible; judges must quote evidence; a fixed transcript test set is re-scored whenever prompts or models change. |
| **Content quality at scale** | Small, reviewed seed set; trust states; expand topic by topic. |
| **USD billing from Nigeria** | See §11. Prepaid credits plus the in-app budget ceiling. |
| **Single point of data loss** (free tier has no backups) | Nightly `pg_dump` to R2 from Phase 1; Supabase Pro backups later. |

---

## 14. Decisions that need your approval

| # | Decision | Recommendation | Alternatives |
|---|---|---|---|
| **D1** | DB access layer | Drizzle + server-side user-scoped repositories + RLS kept on | Prisma (RLS bypassed; app scoping only) · supabase-js only (RLS-native, weaker typing for complex queries) |
| **D2** | Hosting | Vercel Hobby now | Cloudflare Workers via OpenNext (one vendor with R2, more setup friction with Next.js) |
| **D3** | Embedding provider | **OpenAI `text-embedding-3-small` (1536-dim). ✅ Decided 2026-11-20** (follows D4: one provider, one key) | OpenAI embeddings 4-series · Cloudflare Workers AI. *Fixes the vector column size.* |
| **D4** | LLM provider | **OpenAI via the AI SDK. ✅ Decided 2026-11-20** (the user supplied an OpenAI key) | Anthropic · any AI SDK provider (config change) |
| **D5** | Monthly AI budget ceiling | You set it (e.g. $30) | — |
| **D6** | File storage | Cloudflare R2 | Supabase Storage (simpler, but 1 GB free, then paid; egress billed) |
| **D7** | Sign-in method | Email magic link / OTP | Email + password · Google sign-in |
| **D8** | Supabase plan | Start Free, move to Pro ($25) when you rely on it daily (no pausing, backups) | Pro from day one |
| **D9** | Textbook licensing | Please confirm which textbooks/editions you legally own or have institutional access to as PDFs | — |
| **D10** | First topics to seed (Phase 2) | Heart failure, AKI, fluid & electrolytes, shock, acute abdomen, inguinal hernia | Your choice, ideally what your current posting is teaching now |
| **D11** | Planner inputs | Your **current posting**, posting dates and **upcoming exam dates** (MB finals, end-of-posting exams, OSCE) | — |
| **D12** | Package manager / git | **npm + local git repository. ✅ Done 2026-11-20** (baseline commit; no remote yet) | pnpm · private GitHub remote (needed later for CI and off-machine backups) |
| **D14** | Phase order after Phase 2 | **Clinical simulator (Phase 4) and OSCE (Phase 5) move ahead of the knowledge base (Phase 3). ✅ Decided 2026-11-20** because Final MB follows the final postings directly. Cases are AI-written and labelled *not source-checked* until Phase 3 grounding lands | Original order (grounded cases, later practice) |
| **D13** | Strictness of mastery gates (§3.9) | **Hard gates** with a deliberate, logged two-step override. **✅ Approved 2026-11-20** | Soft gates (priority penalty only) · no override at all |

Once these are settled, Phase 1 begins.
