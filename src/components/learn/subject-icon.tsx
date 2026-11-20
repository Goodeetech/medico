import { createElement } from "react";
import {
  Baby,
  Bone,
  BookOpen,
  Brain,
  Ear,
  Eye,
  HandHeart,
  HeartPulse,
  Microscope,
  Pill,
  ScanLine,
  Scissors,
  Syringe,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  medicine: HeartPulse,
  surgery: Scissors,
  "community-medicine": UsersRound,
  paediatrics: Baby,
  "obstetrics-gynaecology": HandHeart,
  orthopaedics: Bone,
  ophthalmology: Eye,
  ent: Ear,
  psychiatry: Brain,
  radiology: ScanLine,
  dermatology: HandHeart,
  anaesthesia: Syringe,
  pathology: Microscope,
  pharmacology: Pill,
};

/** Icon for a subject slug (falls back to a book). */
export function SubjectIcon({ slug, className }: { slug: string; className?: string }) {
  return createElement(ICONS[slug] ?? BookOpen, { className, "aria-hidden": true });
}

export const TEMPLATE_LABEL: Record<string, string> = {
  clinical: "Clinical topic",
  pharmacology: "Pharmacology",
  radiology: "Imaging",
  community: "Community medicine",
  skills: "Clinical skill",
  basic_science: "Foundations",
};
