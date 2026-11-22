/**
 * Clinical case scripts (docs/ARCHITECTURE.md §5). The case is the hidden ground truth:
 * the patient voice only ever receives facts the disclosure engine has released.
 * Cases are versioned TypeScript content (reviewed in git, validated by tests).
 */

export type FactCategory = "hpc" | "pmh" | "drugs" | "allergy" | "fhx" | "shx" | "ros" | "ice";
/** volunteered: said on any relevant/open prompt; open: revealed by an open question about the area; specific: only when asked directly. */
export type Disclosure = "volunteered" | "open" | "specific";

export type CaseFact = {
  key: string;
  category: FactCategory;
  /** Neutral description for the question mapper ("duration of pain"). Never contains the answer or diagnosis. */
  label: string;
  /** What the patient says, in their own words. */
  wording: string;
  disclosure: Disclosure;
  redFlag?: boolean;
  /** Why asking this matters, shown in feedback if missed. */
  why?: string;
};

export const EXAM_SYSTEMS = ["general", "vitals", "cardiovascular", "respiratory", "abdominal", "neurological", "pelvic_rectal", "other"] as const;
export type ExamSystem = (typeof EXAM_SYSTEMS)[number];

export type ExamFinding = { system: ExamSystem; finding: string; abnormal: boolean };

export type CaseInvestigation = { code: string; result: string; abnormal: boolean };

export const DOMAINS = [
  "history",
  "communication",
  "red_flags",
  "examination",
  "investigations",
  "interpretation",
  "differential",
  "management",
  "safety",
  "professionalism",
] as const;
export type Domain = (typeof DOMAINS)[number];

export type RubricMatch =
  | { type: "fact"; key: string }
  | { type: "exam"; system: ExamSystem }
  | { type: "investigation"; code: string }
  | { type: "turn"; turn: "introduction" | "consent" | "closing" }
  /** Judged by the reasoning model at the end, with a quoted piece of evidence. */
  | { type: "judged"; criterion: string };

export type RubricItem = { id: string; domain: Domain; text: string; weight: number; critical?: boolean; match: RubricMatch };

export type ClinicalCase = {
  slug: string;
  version: number;
  title: string;
  subject: "medicine" | "surgery" | "community-medicine" | "obstetrics-gynaecology" | "paediatrics";
  /** Lesson topic this case practises, if any. */
  topicSlug?: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  setting: string;
  /** Shown to the student before the encounter. */
  brief: string;
  patient: { name: string; age: number; sex: "male" | "female"; occupation: string; persona: string; opening: string };
  facts: CaseFact[];
  exam: ExamFinding[];
  /** Normal-by-default findings for systems the case doesn't script. */
  examDefaults?: Partial<Record<ExamSystem, string>>;
  investigations: CaseInvestigation[];
  answers: {
    diagnosis: string;
    differentials: string[];
    criticalActions: string[];
    dangerousMisses: string[];
    idealApproach: string;
  };
  rubric: RubricItem[];
};
