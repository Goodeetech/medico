import { Brain, Repeat, Stethoscope } from "lucide-react";
import { Logo } from "./logo";

const POINTS = [
  { Icon: Repeat, title: "Remember what matters", body: "Spaced repetition brings each topic back just before you'd forget it." },
  { Icon: Stethoscope, title: "Think like a clinician", body: "Clerk fictional patients and practise timed OSCE stations." },
  { Icon: Brain, title: "Learn from real sources", body: "Explanations grounded in your textbooks, guidelines and slides." },
];

/** Deep-navy brand surface used beside auth and setup forms on large screens. */
export function BrandPanel() {
  return (
    <aside className="relative isolate hidden overflow-hidden bg-brand-navy p-10 text-white lg:flex lg:flex-col xl:p-14">
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(90%_60%_at_100%_0%,#0f4f57_0%,transparent_60%),radial-gradient(70%_50%_at_0%_100%,#10305a_0%,transparent_60%),linear-gradient(170deg,#0b1b33,#091a2b)]" />
      <div aria-hidden className="bg-grid absolute inset-0 -z-10 [mask-image:radial-gradient(80%_70%_at_70%_30%,black,transparent)]" />
      <svg aria-hidden viewBox="0 0 600 140" preserveAspectRatio="none" className="absolute inset-x-0 top-[24%] -z-10 h-28 w-full text-[#2ec4b6] opacity-30">
        <path
          d="M0 80h200l14-28 16 56 20-100 22 116 16-44h110l12-20 14 32 12-16h164"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <Logo inverse />

      <div className="mt-auto max-w-md">
        <h2 className="text-[2rem] font-semibold leading-[1.15] tracking-[-0.03em]">
          From knowing medical facts to thinking like a doctor.
        </h2>
        <ul className="mt-10 space-y-6">
          {POINTS.map(({ Icon, title, body }) => (
            <li key={title} className="flex gap-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-[0.65rem] bg-white/[0.07] ring-1 ring-inset ring-white/10">
                <Icon className="size-[1.0625rem] text-[#5fd8cb]" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold">{title}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-white/60">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-12 text-xs text-white/40">For final-year medical students · Built for study, not clinical care</p>
    </aside>
  );
}
