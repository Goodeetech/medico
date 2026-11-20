import {
  BookOpen,
  ClipboardCheck,
  House,
  Library,
  ChartNoAxesCombined,
  Repeat,
  Settings,
  Sparkles,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  Icon: LucideIcon;
  /** Shown in the mobile bottom bar (max five). Everything else lives in the "More" sheet. */
  mobile: boolean;
  description?: string;
};

export type NavGroup = { label: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Study",
    items: [
      { href: "/", label: "Home", Icon: House, mobile: true },
      { href: "/learn", label: "Learn", Icon: BookOpen, mobile: true },
      { href: "/review", label: "Review", Icon: Repeat, mobile: true },
      { href: "/tutor", label: "AI Tutor", Icon: Sparkles, mobile: true },
    ],
  },
  {
    label: "Practice",
    items: [
      { href: "/clinical", label: "Clinical", Icon: Stethoscope, mobile: true },
      {
        href: "/osce",
        label: "OSCE",
        Icon: ClipboardCheck,
        mobile: false,
        description: "Timed stations with station-specific marking",
      },
    ],
  },
  {
    label: "Insights",
    items: [
      {
        href: "/progress",
        label: "Progress",
        Icon: ChartNoAxesCombined,
        mobile: false,
        description: "Mastery, retention and clinical competence",
      },
      {
        href: "/library",
        label: "Library",
        Icon: Library,
        mobile: false,
        description: "Slides, notes, guidelines and textbooks",
      },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export const SETTINGS_ITEM: NavItem = {
  href: "/settings",
  label: "Settings",
  Icon: Settings,
  mobile: false,
  description: "Profile, postings, exams and appearance",
};

/** Mobile bottom-bar order. */
export const MOBILE_ITEMS: NavItem[] = ["/", "/learn", "/review", "/clinical", "/tutor"].map(
  (href) => NAV_ITEMS.find((i) => i.href === href)!,
);

/** Destinations reached from the mobile "More" sheet. */
export const MORE_ITEMS: NavItem[] = [...NAV_ITEMS.filter((i) => !i.mobile), SETTINGS_ITEM];

export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
