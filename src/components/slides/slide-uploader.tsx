"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { FileText, Loader2, Upload } from "lucide-react";
import { createDeckAction } from "@/app/(app)/slides/actions";
import { Button } from "@/components/ui/button";
import { Card, Input, Label, Select } from "@/components/ui/primitives";
import { extractSlides, UnsupportedFileError } from "@/lib/slides/extract";

/** "disease-frequency_v2.pdf" → "Disease frequency v2" */
function tidyTitle(fileName: string) {
  const t = fileName.replace(/\.(pdf|pptx)$/i, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

type Ready = { fileName: string; title: string; slides: string[]; readable: number };

export function SlideUploader({ subjects, defaultSlug }: { subjects: { slug: string; name: string }[]; defaultSlug: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [ready, setReady] = useState<Ready | null>(null);
  const [subject, setSubject] = useState(defaultSlug);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSave] = useTransition();

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setReady(null);
    setReading(true);
    try {
      const { slides } = await extractSlides(file);
      const readable = slides.filter((s) => s.trim().length > 20).length;
      if (slides.join("").trim().length < 200) {
        setError("No text could be read from this file. If the slides are scanned images, export them from PowerPoint as PDF instead.");
      } else {
        setReady({ fileName: file.name, title: tidyTitle(file.name), slides, readable });
      }
    } catch (err) {
      setError(err instanceof UnsupportedFileError ? err.message : "This file couldn't be read. Try exporting it again as PDF.");
    } finally {
      setReading(false);
      if (input.current) input.current.value = "";
    }
  };

  const save = () => {
    if (!ready) return;
    setError(null);
    startSave(async () => {
      try {
        const res = await createDeckAction({ title: ready.title || ready.fileName, fileName: ready.fileName, subjectSlug: subject, slides: ready.slides });
        if ("error" in res) setError(res.error);
        else router.push(`/slides/${res.id}`);
      } catch {
        setError("Couldn't save. Check your connection and try again.");
      }
    });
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
              </p>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="deck-title">Lecture title</Label>
            <Input id="deck-title" className="h-11" value={ready.title} onChange={(e) => setReady({ ...ready, title: e.target.value })} maxLength={120} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="deck-subject">Posting</Label>
            <Select id="deck-subject" className="h-11" value={subject} onChange={(e) => setSubject(e.target.value)}>
              {subjects.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" size="lg" onClick={() => setReady(null)} disabled={saving}>
              Cancel
            </Button>
            <Button size="lg" onClick={save} disabled={saving || !ready.title.trim()}>
              {saving ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {saving ? "Saving…" : "Save deck"}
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
