/** Authored/generated lesson content, before it is written to the database. */

export type ContentOption = { text: string; correct?: boolean; rationale: string };

export type ContentQuestion = {
  /** 1 recall · 2 understanding (why/mechanism) · 3 application (vignette) */
  tier: 1 | 2 | 3;
  stem: string;
  options: ContentOption[];
  explanation: string;
  difficulty?: 1 | 2 | 3 | 4 | 5;
};

export type ContentSection = {
  kind: string;
  title: string;
  /** Lightweight markdown: paragraphs, **bold**, "- " bullets, "### " sub-headings. */
  body: string;
  /** Checkpoint pool: each attempt draws a subset that always includes a tier ≥ 2 question. */
  checkpoint: ContentQuestion[];
};

export type ContentLesson = {
  topicSlug: string;
  /** One-line plain-English hook. */
  intro: string;
  sections: ContentSection[];
  flashcards: { front: string; back: string }[];
  /** Boss-round vignettes (tier 3) for the topic exit gate. */
  boss: ContentQuestion[];
};
