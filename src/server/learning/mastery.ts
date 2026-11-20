/**
 * Academic mastery from evidence (docs/ARCHITECTURE.md §3.5). Pure.
 *
 * Each reviewed item contributes p = predicted recall at a horizon (7 days, or the next exam
 * when sooner). Dimension scores use Bayesian shrinkage toward a low prior, so a couple of lucky
 * answers can't produce a high score. Application is weighted highest: recall without
 * application must not look like mastery.
 */

export type ItemEvidence = {
  tier: 1 | 2 | 3;
  /** 1–5 */
  difficulty: number;
  /** Predicted retrievability at the horizon, 0–1. Never-reviewed items are excluded by the caller. */
  p: number;
};

export type MasteryInput = {
  items: ItemEvidence[];
  /** Knowledge points in the topic, and how many have been tested at least once. */
  knowledgePoints: number;
  knowledgePointsTested: number;
  /** At least one successful review after an interval of ≥ 21 days (proves long-term retention). */
  hasLongIntervalSuccess: boolean;
};

export type AcademicLabel = "not_started" | "learning" | "familiar" | "proficient" | "mastered";

export type Mastery = {
  recall: number;
  understanding: number;
  application: number;
  coverage: number;
  academicMastery: number;
  label: AcademicLabel;
};

export const PRIOR = 0.3;
export const PRIOR_WEIGHT = 3;

const difficultyWeight = (d: number) => (d <= 2 ? 1 : d === 3 ? 1.25 : 1.5);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Shrunk weighted mean of p over one tier. */
export function dimensionScore(items: ItemEvidence[]): number {
  let num = PRIOR_WEIGHT * PRIOR;
  let den = PRIOR_WEIGHT;
  for (const it of items) {
    const w = difficultyWeight(it.difficulty);
    num += w * clamp01(it.p);
    den += w;
  }
  return num / den;
}

export function computeMastery(input: MasteryInput): Mastery {
  const byTier = (t: 1 | 2 | 3) => input.items.filter((i) => i.tier === t);
  const recall = dimensionScore(byTier(1));
  const understanding = dimensionScore(byTier(2));
  const application = dimensionScore(byTier(3));
  const coverage = input.knowledgePoints > 0 ? clamp01(input.knowledgePointsTested / input.knowledgePoints) : 0;
  const academicMastery = (0.3 * recall + 0.3 * understanding + 0.4 * application) * Math.min(1, coverage / 0.8);

  let label: AcademicLabel;
  if (input.items.length === 0) label = "not_started";
  else if (
    academicMastery >= 0.85 &&
    recall >= 0.75 &&
    understanding >= 0.75 &&
    application >= 0.75 &&
    coverage >= 0.8 &&
    input.hasLongIntervalSuccess
  )
    label = "mastered";
  else if (academicMastery >= 0.75 && recall >= 0.6 && understanding >= 0.6 && application >= 0.6) label = "proficient";
  else if (academicMastery >= 0.5) label = "familiar";
  else label = "learning";

  return { recall, understanding, application, coverage, academicMastery, label };
}
