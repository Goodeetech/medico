/**
 * OSCE examination stations (docs/ARCHITECTURE.md §6). Each station has its OWN checklist.
 * Stations are versioned code while hand-curated; attempts reference slug + version.
 */

export type OsceStep = {
  key: string;
  /** Neutral description for the step recogniser ("inspects the hands"). */
  label: string;
  /** What the candidate finds when performing this step (shown immediately). */
  finding: string;
  /** Expected position in the ideal sequence (ascending). */
  order: number;
  weight: number;
  critical?: boolean;
};

export type ExaminerQuestion = { id: string; question: string; criterion: string; weight: number };

export type OsceStation = {
  slug: string;
  version: number;
  title: string;
  category: "examination" | "history" | "communication" | "data_interpretation";
  durationS: number;
  readingS: number;
  /** Candidate instructions shown during reading time. */
  task: string;
  scenario: string;
  steps: OsceStep[];
  examinerQuestions: ExaminerQuestion[];
  /** Expected summary of findings and conclusion (answer key for the examiner). */
  answerKey: string;
  idealSequence: string;
};
