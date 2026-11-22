/**
 * Split a deck into study parts of consecutive slides (pure; unit-tested).
 * A part closes when it reaches `maxSlides` slides or `maxChars` characters of slide text,
 * so one lesson never has to cover more than it can teach properly. A very small last part
 * (few slides and little text) is merged into the one before it.
 */
export const PART_LIMITS = { maxSlides: 20, maxChars: 9000, minTail: 5 } as const;

export type PartRange = { partNo: number; slideFrom: number; slideTo: number };

export function splitIntoParts(slideLengths: number[], limits: { maxSlides: number; maxChars: number; minTail: number } = PART_LIMITS): PartRange[] {
  const parts: { from: number; to: number; chars: number }[] = [];
  let from = 1;
  let chars = 0;
  for (let n = 1; n <= slideLengths.length; n++) {
    const len = slideLengths[n - 1];
    const size = n - from;
    if (size > 0 && (size >= limits.maxSlides || chars + len > limits.maxChars)) {
      parts.push({ from, to: n - 1, chars });
      from = n;
      chars = 0;
    }
    chars += len;
  }
  if (slideLengths.length >= from) parts.push({ from, to: slideLengths.length, chars });

  // Merge a tiny tail (few slides AND little text) into the previous part.
  if (parts.length > 1) {
    const last = parts[parts.length - 1];
    if (last.to - last.from + 1 < limits.minTail && last.chars < limits.maxChars / 3) {
      parts.pop();
      parts[parts.length - 1].to = last.to;
    }
  }
  return parts.map((p, i) => ({ partNo: i + 1, slideFrom: p.from, slideTo: p.to }));
}

/** Tidy extracted slide text: collapse runs of spaces, drop empty lines, cap length. */
export function cleanSlideText(raw: string, cap = 4000): string {
  return raw
    .split("\n")
    .map((l) => l.replace(/[ \t ]+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .slice(0, cap);
}

/**
 * Make section slide ranges valid: in order, inside the part, contiguous and covering every slide.
 * The model is asked for this already; this only repairs small slips (pure).
 */
export function fitRanges<T extends { slide_from: number; slide_to: number }>(sections: T[], from: number, to: number): T[] {
  let next = from;
  return sections.map((s, i) => {
    const last = i === sections.length - 1;
    const remaining = sections.length - 1 - i;
    const start = Math.min(next, to); // more sections than slides: the extras share the last slide
    const end = last ? to : Math.max(start, Math.min(s.slide_to, to - remaining));
    next = end + 1;
    return { ...s, slide_from: start, slide_to: end };
  });
}
