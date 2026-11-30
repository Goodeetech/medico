"use client";

import { useState } from "react";
import { extractSlides } from "@/lib/slides/extract";

/** DEV-ONLY: checks slide-picture detection and rendering in a real browser (no AI calls). */
export function FigureProbe() {
  const [out, setOut] = useState<{ slides: number; figures: { slide: number; scanned: boolean; images: string[] }[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-3 p-4">
      <input
        type="file"
        aria-label="probe file"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            const deck = await extractSlides(f);
            const figures = await Promise.all(deck.figures.map(async (fig) => ({ slide: fig.slide, scanned: fig.scanned, images: await fig.render() })));
            setOut({ slides: deck.slides.length, figures });
          } catch (err) {
            setError(String(err));
          }
        }}
      />
      {error ? <p data-testid="probe-error">{error}</p> : null}
      {out ? (
        <div data-testid="probe-result">
          <p>
            slides={out.slides} figures={out.figures.map((f) => `${f.slide}${f.scanned ? "(scanned)" : ""}:${f.images.length}img:${f.images.map((i) => Math.round(i.length / 1024)).join("+")}KB`).join(", ")}
          </p>
          {out.figures.map((f) =>
            // eslint-disable-next-line @next/next/no-img-element -- in-memory data URLs from the probe, not site images
            f.images.map((src, k) => <img key={`${f.slide}-${k}`} src={src} alt={`slide ${f.slide}`} className="w-40 border" />),
          )}
        </div>
      ) : null}
    </div>
  );
}
