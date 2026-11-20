/**
 * DEV-ONLY fixture data for the design preview (/dev/preview/*).
 * Never import this from a real page: MEDICO must not show hardcoded learner data.
 */
import type { HomeViewProps } from "@/components/views/home-view";
import type { SubjectDetail, SubjectSummary, TopicDetail } from "@/components/views/learn-views";
import { CURRICULUM, SYSTEMS } from "@/server/curriculum/seed-data";

export const homeNew: HomeViewProps = {
  dateLabel: "Friday 20 November",
  greeting: "Good morning",
  dailyGoalMinutes: 60,
  steps: [
    { key: "profile", label: "Tell MEDICO your name and daily study time", done: false },
    { key: "postings", label: "Mark your current, completed and upcoming postings", done: false },
    { key: "exams", label: "Add your upcoming exam dates", done: false },
  ],
  current: [],
  exam: null,
};

export const homeSetUp: HomeViewProps = {
  dateLabel: "Friday 20 November",
  greeting: "Good morning",
  firstName: "Ada",
  dailyGoalMinutes: 90,
  steps: [
    { key: "profile", label: "Tell MEDICO your name and daily study time", done: true },
    { key: "postings", label: "Mark your current, completed and upcoming postings", done: true },
    { key: "exams", label: "Add your upcoming exam dates", done: false },
  ],
  current: [{ postingName: "Medicine II", subjectName: "Medicine", progress: 0.42 }],
  exam: { title: "Medicine end-of-posting exam", dateLabel: "Mon 14 December", subjectName: "Medicine", daysLeft: 24 },
};

export const subjects: SubjectSummary[] = [
  { id: "1", slug: "medicine", name: "Medicine", isMajor: true, topicCount: 58, description: "Internal medicine across Medicine I and Medicine II." },
  { id: "2", slug: "surgery", name: "Surgery", isMajor: true, topicCount: 52, description: "General and specialty surgery across Surgery I and Surgery II." },
  { id: "3", slug: "community-medicine", name: "Community Medicine", isMajor: true, topicCount: 34, description: "Epidemiology, biostatistics, public health and health systems." },
  ...[
    ["paediatrics", "Paediatrics", 6],
    ["obstetrics-gynaecology", "Obstetrics & Gynaecology", 6],
    ["orthopaedics", "Orthopaedics", 4],
    ["ophthalmology", "Ophthalmology", 3],
    ["ent", "ENT", 3],
    ["psychiatry", "Psychiatry", 3],
    ["radiology", "Radiology", 3],
    ["dermatology", "Dermatology", 3],
    ["anaesthesia", "Anaesthesia", 2],
    ["pathology", "Pathology", 3],
    ["pharmacology", "Pharmacology", 3],
  ].map(([slug, name, n], i) => ({
    id: `p${i}`,
    slug: slug as string,
    name: name as string,
    isMajor: false,
    topicCount: n as number,
    description: `${name} — previous posting, kept in revision.`,
  })),
];

const SYSTEM_NAME = new Map<string, string>(SYSTEMS.map(([slug, name]) => [slug, name]));
const medicine = CURRICULUM.find((c) => c.slug === "medicine")!;

/** The real Medicine catalogue structure (14 specialties), so long names and lengths are realistic. */
export const subjectDetail: SubjectDetail = {
  subject: { slug: medicine.slug, name: medicine.name, description: medicine.description, isMajor: true },
  postings: medicine.postings.map((p) => p.name),
  specialties: medicine.specialties.map((sp) => ({
    id: sp.slug,
    name: sp.name,
    topics: sp.topics.map((t) => ({
      topicId: t.slug,
      topicSlug: t.slug,
      topicTitle: t.title,
      difficulty: t.difficulty ?? 3,
      isSample: ["heart-failure", "acute-kidney-injury"].includes(t.slug),
      systemName: t.system ? (SYSTEM_NAME.get(t.system) ?? null) : null,
    })),
  })),
};

export const topicDetail: TopicDetail = {
  topic: {
    slug: "heart-failure",
    title: "Heart failure",
    summary: null,
    difficulty: 3,
    lessonTemplate: "clinical",
    isSample: true,
    specialtyName: "Cardiology",
    subjectName: "Medicine",
    subjectSlug: "medicine",
    systemName: "Cardiovascular",
  },
  prerequisites: [{ slug: "cardiac-physiology", title: "Cardiac physiology", kind: "prerequisite" }],
  related: [
    { slug: "hypertension", title: "Hypertension", kind: "related" },
    { slug: "ecg-interpretation", title: "ECG interpretation", kind: "related" },
    { slug: "acute-kidney-injury", title: "Acute kidney injury", kind: "complication_of" },
  ],
  leadsTo: [{ slug: "cardiogenic-shock", title: "Cardiogenic shock", kind: "prerequisite" }],
  postings: ["Medicine I", "Medicine II"],
};

const DEMO_STATUS: Record<string, { status: "completed" | "current" | "upcoming"; startDate?: string; endDate?: string }> = {
  "medicine-1": { status: "completed" },
  "medicine-2": { status: "current", startDate: "2026-10-05", endDate: "2026-12-18" },
  "surgery-1": { status: "upcoming" },
  paediatrics: { status: "completed" },
  "obstetrics-gynaecology": { status: "completed" },
};

/** Every real posting, with a few demo statuses. */
const allPostings = CURRICULUM.flatMap((subject) =>
  subject.postings.map((p) => ({
    postingId: p.slug,
    postingName: p.name,
    subjectName: subject.name,
    isMajor: subject.isMajor,
    status: DEMO_STATUS[p.slug]?.status ?? null,
    startDate: DEMO_STATUS[p.slug]?.startDate ?? null,
    endDate: DEMO_STATUS[p.slug]?.endDate ?? null,
  })),
);

export const settings = {
  email: "student@example.com",
  profile: { displayName: "Ada", institution: "College of Medicine", dailyGoalMinutes: 90, aiMonthlyBudgetUsd: "15.00" },
  postings: allPostings,
  exams: [{ id: "e1", title: "Medicine end-of-posting exam", examDate: "2026-12-14", subjectName: "Medicine" }],
  subjects: subjects.slice(0, 3).map((s) => ({ id: s.id, name: s.name })),
};
