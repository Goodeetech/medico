import { Fragment } from "react";
import { cn } from "@/lib/utils";

/**
 * Minimal, safe renderer for lesson text: "### " headings, "- " bullets, "1. " numbered lists,
 * paragraphs, **bold** and *italic*. Builds React elements (no innerHTML), so content can't inject markup.
 */
export function RichText({ text, className }: { text: string; className?: string }) {
  const blocks: React.ReactNode[] = [];
  const lines = text.replace(/\r/g, "").split("\n");
  let i = 0;
  let key = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (line.startsWith("### ")) {
      blocks.push(
        <h3 key={key++} className="mt-6 text-[0.9375rem] font-semibold tracking-[-0.01em] text-foreground first:mt-0">
          <Inline text={line.slice(4)} />
        </h3>,
      );
      i++;
      continue;
    }
    const bullet = /^- /;
    const numbered = /^\d+\. /;
    if (bullet.test(line) || numbered.test(line)) {
      const isNumbered = numbered.test(line);
      const items: string[] = [];
      while (i < lines.length && (isNumbered ? numbered : bullet).test(lines[i])) {
        items.push(lines[i].replace(isNumbered ? numbered : bullet, ""));
        i++;
      }
      const List = isNumbered ? "ol" : "ul";
      blocks.push(
        <List key={key++} className={cn("mt-3 space-y-2 pl-5", isNumbered ? "list-decimal" : "list-disc", "marker:text-subtle")}>
          {items.map((it, j) => (
            <li key={j} className="pl-1">
              <Inline text={it} />
            </li>
          ))}
        </List>,
      );
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(### |- |\d+\. )/.test(lines[i])) {
      para.push(lines[i]);
      i++;
    }
    blocks.push(
      <p key={key++} className="mt-3 first:mt-0">
        <Inline text={para.join(" ")} />
      </p>,
    );
  }
  return <div className={cn("text-[0.9688rem] leading-[1.7] text-foreground-2", className)}>{blocks}</div>;
}

function Inline({ text }: { text: string }) {
  // Split on **bold** first, then *italic* inside the remaining parts.
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((p, i) => {
        if (p.startsWith("**") && p.endsWith("**")) return <strong key={i} className="font-semibold text-foreground">{p.slice(2, -2)}</strong>;
        const sub = p.split(/(\*[^*]+\*)/g);
        return (
          <Fragment key={i}>
            {sub.map((s, j) => (s.startsWith("*") && s.endsWith("*") && s.length > 2 ? <em key={j}>{s.slice(1, -1)}</em> : s))}
          </Fragment>
        );
      })}
    </>
  );
}
