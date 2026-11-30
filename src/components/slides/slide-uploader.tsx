"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { FileText, ImageIcon, Loader2, Upload } from "lucide-react";
import { createDeckAction } from "@/app/(app)/slides/actions";
import { Button } from "@/components/ui/button";
import { Card, Input, Label, Select } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { extractSlides, UnsupportedFileError, type SlideFigure } from "@/lib/slides/extract";

/** "disease-frequency_v2.pdf" → "Disease frequency v2" */
function tidyTitle(fileName: string) {
  const t = fileName.replace(/\.(pdf|pptx)$/i, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Most pictures read per deck (cost cap), and the measured cost per slide (about 0.3¢, rounded up). */
const MAX_FIGURES = 40;
const CENTS_PER_FIGURE = 0.4;
const MIN_TEXT = 200;

type Ready = { fileName: string; title: string; slides: string[]; readable: number; figures: SlideFigure[] };
type Progress = { done: number; total: number };

export function SlideUploader({ subjects, defaultSlug }: { subjects: { slug: string; name: string }[]; defaultSlug: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const skip = useRef(false);
  const [reading, setReading] = useState(false);
  const [ready, setReady] = useState<Ready | null>(null);
  const [readFigures, setReadFigures] = useState(true);
  const [subject, setSubject] = useState(defaultSlug);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);

  const textLength = ready ? ready.slides.join("").trim().length : 0;
  const scannedDeck = Boolean(ready && textLength < MIN_TEXT);
  const figures = ready ? ready.figures.slice(0, MAX_FIGURES) : [];
  const cents = Math.max(1, Math.ceil(figures.length * CENTS_PER_FIGURE));
  const willRead = figures.length > 0 && (readFigures || scannedDeck);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setReady(null);
    setReading(true);
    try {
      const { slides, figures: found } = await extractSlides(file);
      const readable = slides.filter((s) => s.trim().length > 20).length;
      if (slides.join("").trim().length < MIN_TEXT && found.length === 0) {
        setError("No text or pictures could be read from this file. Try exporting it again from PowerPoint as PDF.");
      } else {
        setReady({ fileName: file.name, title: tidyTitle(file.name), slides, readable, figures: found });
        setReadFigures(true);
      }
    } catch (err) {
      setError(err instanceof UnsupportedFileError ? err.message : "This file couldn't be read. Try exporting it again as PDF.");
    } finally {
      setReading(false);
      if (input.current) input.current.value = "";
    }
  };

  /** Read the chosen slides' pictures (two at a time) and append the text to those slides. */
  const readPictures = async (slides: string[]): Promise<{ slides: string[]; budgetHit: boolean }> => {
    const out = [...slides];
    const subjectName = subjects.find((s) => s.slug === subject)?.name ?? "";
    let next = 0;
    let done = 0;
    let budgetHit = false;
    setProgress({ done: 0, total: figures.length });
    const worker = async () => {
      while (!skip.current && !budgetHit && next < figures.length) {
        const fig = figures[next++];
        try {
          const images = await fig.render();
          const res = await fetch("/api/slides/describe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ images, slideText: out[fig.slide - 1].slice(0, 3000), subject: subjectName }),
            // A stalled request (e.g. the network dropped) skips this picture instead of holding up the deck.
            signal: AbortSignal.timeout(75_000),
          });
          if (res.status === 402) {
            budgetHit = true;
            break;
          }
          if (res.ok) {
            const { decorative, description } = (await res.json()) as { decorative: boolean; description: string };
            if (!decorative && description) out[fig.slide - 1] = `${out[fig.slide - 1]}\n[Figure] ${description}`.trim();
          }
        } catch {
          // One slide's picture failing never stops the deck; its text is still saved.
        }
        setProgress({ done: ++done, total: figures.length });
      }
    };
    await Promise.all([worker(), worker()]);
    return { slides: out, budgetHit };
  };

  const save = async () => {
    if (!ready || saving) return;
    setError(null);
    setSaving(true);
    skip.current = false;
    try {
      let slides = ready.slides;
      if (willRead) {
        const r = await readPictures(slides);
        slides = r.slides;
        if (r.budgetHit) setError("Your monthly AI budget was reached, so the remaining pictures weren't read. The deck is saved with what was read.");
      }
      if (slides.join("").trim().length < MIN_TEXT) {
        setError("Not enough could be read from this deck to teach it. Try a clearer PDF export.");
        return;
      }
      const res = await createDeckAction({ title: ready.title || ready.fileName, fileName: ready.fileName, subjectSlug: subject, slides });
      if ("error" in res) setError(res.error);
      else router.push(`/slides/${res.id}`);
    } catch {
      setError("Couldn't save. Check your connection and try again.");
    } finally {
      setSaving(false);
      setProgress(null);
    }
  };

  return (
    <Card>
      <input ref={input} type="file" accept=".pdf,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
      {!ready ? (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={reading}
          className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-border px-4 py-8 text-center transition-colors hover:border-primary/50 hover:bg-primary-soft/40 disabled:opacity-70"
        >
          {reading ? <Loader2 className="size-7 animate-spin text-primary" aria-hidden /> : <Upload className="size-7 text-primary" aria-hidden />}
          <span className="text-[0.9375rem] font-semibold">{reading ? "Reading your slides…" : "Choose lecture slides"}</span>
          <span className="text-xs text-muted">PDF or PowerPoint (.pptx). The file stays on your phone; only its text is saved.</span>
        </button>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <FileText className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{ready.fileName}</p>
              <p className="text-xs text-muted">
                {ready.slides.length} slides · text found on {ready.readable}
                {ready.figures.length ? ` · pictures on ${ready.figures.length}` : ""}
              </p>
            </div>
          </div>

          {ready.figures.length ? (
            scannedDeck ? (
              <p className="flex gap-2.5 rounded-xl bg-primary-soft/60 px-3.5 py-3 text-sm leading-relaxed text-foreground-2 ring-1 ring-inset ring-primary/15">
                <ImageIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                <span>
                  This deck looks scanned, so MEDICO will read it from the slide images
                  {figures.length < ready.figures.length ? ` (first ${figures.length} slides)` : ""}: about {cents}¢.
                </span>
              </p>
            ) : (
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border px-3.5 py-3">
                <input type="checkbox" checked={readFigures} onChange={(e) => setReadFigures(e.target.checked)} className="mt-0.5 size-4 accent-[var(--primary)]" />
                <span className="text-sm leading-relaxed">
                  <span className="block font-semibold">Also read diagrams and pictures</span>
                  <span className="text-muted">
                    {ready.figures.length} {ready.figures.length === 1 ? "slide has" : "slides have"} diagrams, tables or images
                    {figures.length < ready.figures.length ? ` (the first ${figures.length} are read)` : ""}. About {cents}¢, once.
                  </span>
                </span>
              </label>
            )
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="deck-title">Lecture title</Label>
            <Input id="deck-title" className="h-11" value={ready.title} onChange={(e) => setReady({ ...ready, title: e.target.value })} maxLength={120} disabled={saving} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="deck-subject">Posting</Label>
            <Select id="deck-subject" className="h-11" value={subject} onChange={(e) => setSubject(e.target.value)} disabled={saving}>
              {subjects.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>

          {progress ? (
            <div>
              <div className="flex items-center justify-between text-xs text-muted">
                <span>
                  Reading pictures: {progress.done} of {progress.total}
                </span>
                <button type="button" onClick={() => (skip.current = true)} className="font-medium text-primary">
                  Skip the rest
                </button>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-primary-soft" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done}>
                <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${Math.max(3, (progress.done / Math.max(1, progress.total)) * 100)}%` }} />
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" size="lg" onClick={() => setReady(null)} disabled={saving}>
              Cancel
            </Button>
            <Button size="lg" onClick={save} disabled={saving || !ready.title.trim()} className={cn(saving && "cursor-wait")}>
              {saving ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {saving ? (progress ? "Reading…" : "Saving…") : "Save deck"}
            </Button>
          </div>
        </div>
      )}
      {error ? (
        <p role="alert" className="mt-3 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </Card>
  );
}
