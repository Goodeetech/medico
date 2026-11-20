import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  BookOpen,
  BookOpenCheck,
  Brain,
  CalendarRange,
  ChartNoAxesCombined,
  ClipboardCheck,
  FileStack,
  FileText,
  Gauge,
  Layers,
  ListChecks,
  MessagesSquare,
  Quote,
  Repeat,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Target,
  Timer,
  TrendingUp,
  Upload,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/primitives";
import { FeaturePreview, PracticeTabs } from "./feature-preview";

const browseCurriculum = (
  <Button asChild variant="secondary">
    <Link href="/learn">
      <BookOpen aria-hidden />
      Browse curriculum
    </Link>
  </Button>
);

export function ReviewView() {
  return (
    <>
      <PageHeader
        eyebrow="Spaced repetition"
        title="Review"
        subtitle="Only what you are about to forget, at the moment it is most worth reviewing."
      />
      <FeaturePreview
        icon={<Repeat />}
        title="Your review queue is empty"
        body="As you study topics, MEDICO schedules each card and question with FSRS, a proven spaced-repetition algorithm. Items return here when your memory of them starts to fade, so you never revise everything equally."
        capabilities={[
          { icon: <Layers />, title: "Due flashcards", body: "Scheduled by difficulty, stability and how well you recalled them last time." },
          { icon: <Brain />, title: "Active recall", body: "Short-answer, mechanism and clinical-reasoning questions with no answer shown first." },
          { icon: <CalendarRange />, title: "Cumulative quizzes", body: "Weekly and monthly tests that mix old and new topics that genuinely belong together." },
          { icon: <Target />, title: "Weak-topic repair", body: "Repeated misses trigger a different explanation, not just another repeat." },
        ]}
        action={browseCurriculum}
      />
    </>
  );
}

export function ClinicalView() {
  return (
    <>
      <PageHeader
        eyebrow="Practice"
        title="Clinical"
        subtitle="Clerk fictional patients, reason through differentials and plan management."
      />
      <PracticeTabs active="clinical" />
      <FeaturePreview
        icon={<Stethoscope />}
        title="Clerk a patient from first question to management plan"
        body="The patient only tells you what you ask for. Take a focused history, request examination findings and investigations, then commit to a diagnosis and plan. Every encounter is scored against a clinical rubric."
        capabilities={[
          { icon: <UserRound />, title: "Realistic fictional patients", body: "Common Nigerian presentations alongside international cases, with consistent histories." },
          { icon: <Timer />, title: "Learning, exam and challenge modes", body: "Untimed practice, a visible station timer, or progressively harder cases." },
          { icon: <ListChecks />, title: "Rubric-based feedback", body: "Domain scores, missed questions, red flags and an ideal approach to compare against." },
          { icon: <AlertTriangle />, title: "Safety first", body: "Dangerous omissions, such as a missed time-critical diagnosis, are always called out." },
        ]}
        steps={[
          "Introduce yourself, gain consent and take a focused history.",
          "Request examination findings and interpret what you find.",
          "Order investigations and build a prioritised differential.",
          "Commit to a diagnosis and plan, then review your feedback.",
        ]}
        stepsTitle="An encounter"
        footnote={
          <>
            <ShieldCheck aria-hidden />
            All patients are fictional educational simulations, not clinical guidance.
          </>
        }
      />
    </>
  );
}

export function OsceView() {
  return (
    <>
      <PageHeader eyebrow="Practice" title="OSCE" subtitle="Timed stations, each marked against its own checklist." />
      <PracticeTabs active="osce" />
      <FeaturePreview
        icon={<ClipboardCheck />}
        title="Exam-style stations with station-specific marking"
        body="Read the candidate instructions, start the countdown and talk through what you would do. An examiner marks you against that station's own checklist, never a generic one, then shows the ideal sequence and the steps you missed."
        capabilities={[
          { icon: <Activity />, title: "Examination stations", body: "Cardiovascular, respiratory, abdominal, neurological, thyroid, breast and more." },
          { icon: <MessagesSquare />, title: "History & communication", body: "Focused histories, breaking bad news and drug counselling." },
          { icon: <ScanLine />, title: "Data interpretation", body: "ECGs, X-rays and laboratory results under time pressure." },
          { icon: <Gauge />, title: "Checklist and global score", body: "Preparation, technique, findings, interpretation and professionalism." },
        ]}
      />
    </>
  );
}

export function TutorView() {
  return (
    <>
      <PageHeader
        eyebrow="Ask anything"
        title="AI Tutor"
        subtitle="A patient, precise lecturer that knows your posting, your progress and your weak areas."
      />
      <FeaturePreview
        icon={<Sparkles />}
        title="Explanations that start simple and go as deep as you need"
        body="Ask about anything you don't understand. The tutor explains it in plain English, then the proper medical account, the mechanism, a clinical example and the exam traps, and ends by checking you understood."
        capabilities={[
          { icon: <Quote />, title: "Source-grounded answers", body: "Teaching is drawn from your textbooks and guidelines, with the source shown." },
          { icon: <ShieldCheck />, title: "Says when it can't verify", body: "Unverified claims are labelled, and drug doses are never guessed." },
          { icon: <Brain />, title: "Knows where you are", body: "Uses your posting, studied topics and past mistakes to tailor each explanation." },
          { icon: <MessagesSquare />, title: "Natural follow-ups", body: "“Explain it more simply”, “Compare it with…”, “Test me on this”." },
        ]}
        footnote={
          <>
            <ShieldCheck aria-hidden />
            A learning aid, not a substitute for supervision, institutional protocols or clinical judgement.
          </>
        }
      />
    </>
  );
}

export function ProgressView() {
  return (
    <>
      <PageHeader
        eyebrow="Insights"
        title="Progress"
        subtitle="Academic mastery and clinical competence, tracked separately and only from real evidence."
      />
      <FeaturePreview
        icon={<ChartNoAxesCombined />}
        title="No evidence yet, so no scores yet"
        body="Scores appear once you've answered questions, completed cases and attempted OSCE stations. MEDICO never shows a percentage it can't back up."
        capabilities={[
          { icon: <BookOpenCheck />, title: "What you know", body: "Recall performance and long-term retention for every topic." },
          { icon: <Stethoscope />, title: "What you can apply", body: "Clinical reasoning from cases, kept separate from MCQ scores." },
          { icon: <TrendingUp />, title: "What you keep forgetting", body: "Topics whose retention is slipping, surfaced before they're gone." },
          { icon: <Gauge />, title: "Confidence calibration", body: "Whether how sure you feel matches how often you're right." },
        ]}
        action={browseCurriculum}
      />
    </>
  );
}

export function LibraryView() {
  return (
    <>
      <PageHeader
        eyebrow="Sources"
        title="Library"
        subtitle="Lecture slides, notes, guidelines and the textbooks you are authorised to use."
      />
      <FeaturePreview
        icon={<FileStack />}
        title="Turn your slides into knowledge"
        body="Upload a lecturer's slides and MEDICO breaks them into sections, explains the difficult parts, checks key claims against your references and builds questions and flashcards, each traceable to its slide."
        capabilities={[
          { icon: <Upload />, title: "PDFs, slides and notes", body: "Lecture decks, handouts, past questions and your own notes." },
          { icon: <FileText />, title: "Page-level provenance", body: "Every generated question links back to its slide and supporting reference." },
          { icon: <ShieldCheck />, title: "Cross-checked claims", body: "A slide that conflicts with a reliable reference is flagged, not trusted." },
          { icon: <Repeat />, title: "Straight into revision", body: "Generated cards join your spaced-repetition schedule automatically." },
        ]}
        steps={[
          "Upload a PDF or presentation.",
          "Content is extracted and split into logical sections.",
          "Key claims are cross-checked against your references.",
          "Questions and flashcards are scheduled for review.",
        ]}
        footnote={
          <>
            <AlertTriangle aria-hidden />
            Only upload material you are authorised to use. Never upload identifiable patient records.
          </>
        }
      />
    </>
  );
}
