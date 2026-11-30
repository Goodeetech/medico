/**
 * Read the text of each slide in the browser, so the file itself never has to be uploaded.
 * Supports PDF (via unpdf / pdf.js) and PowerPoint .pptx (via JSZip). The libraries are
 * loaded only when a file is chosen.
 *
 * Slides with pictures that carry teaching content (diagrams, tables as images, charts, scanned
 * slides) are listed as `figures`; each can be rendered to JPEG data URLs on demand, to be read
 * by the AI only if the student opts in. Detecting figures never affects text extraction: any
 * failure there just means no figures.
 */

export type SlideFigure = {
  /** 1-based slide number. */
  slide: number;
  /** The slide is essentially an image (scanned): its text can only come from the picture. */
  scanned: boolean;
  /** JPEG data URLs (1–2) for this slide's pictures. */
  render: () => Promise<string[]>;
};

export type ExtractedDeck = { slides: string[]; kind: "pdf" | "pptx"; figures: SlideFigure[] };

export class UnsupportedFileError extends Error {}

/** A PDF page counts as having a figure when pictures cover this share of it (a logo covers far less). */
const MIN_COVERAGE = 0.12;
/** PowerPoint pictures smaller than this (in pixels or bytes) are icons, bullets or logos. */
const MIN_PIXELS = 200 * 120;
const MIN_BYTES = 6_000;
const MAX_WIDTH = 1100;
const JPEG_QUALITY = 0.72;

export async function extractSlides(file: File): Promise<ExtractedDeck> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf") || file.type === "application/pdf") return { kind: "pdf", ...(await fromPdf(file)) };
  if (name.endsWith(".pptx")) return { kind: "pptx", ...(await fromPptx(file)) };
  if (name.endsWith(".ppt")) throw new UnsupportedFileError("Old .ppt files can't be read. Open it in PowerPoint and save it as .pptx or PDF.");
  throw new UnsupportedFileError("Choose a PDF or PowerPoint (.pptx) file.");
}

async function fromPdf(file: File): Promise<{ slides: string[]; figures: SlideFigure[] }> {
  const { getDocumentProxy, extractText, inspectPages, renderPageAsImage } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
  const { text } = await extractText(pdf, { mergePages: false });

  let figures: SlideFigure[] = [];
  try {
    const { pages } = await inspectPages(pdf);
    figures = pages.flatMap((p, i) => {
      // Coverage alone decides (a scan covers most of the page; a logo next to a short title doesn't).
      if (p.imageCoverage < MIN_COVERAGE) return [];
      const scanned = p.imageCoverage >= 0.5 && p.textLength < 40;
      const n = i + 1;
      return [
        {
          slide: n,
          scanned,
          render: async () => [await renderPageAsImage(pdf, n, { width: MAX_WIDTH, format: "jpeg", quality: JPEG_QUALITY, toDataURL: true })],
        },
      ];
    });
  } catch {
    figures = [];
  }
  return { slides: text, figures };
}

async function fromPptx(file: File): Promise<{ slides: string[]; figures: SlideFigure[] }> {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const read = (path: string) => zip.file(path)?.async("string") ?? Promise.resolve(null);
  const parse = (xml: string) => new DOMParser().parseFromString(xml, "application/xml");

  // Slide order comes from presentation.xml (file names don't follow the order once slides are moved).
  const [presXml, relsXml] = await Promise.all([read("ppt/presentation.xml"), read("ppt/_rels/presentation.xml.rels")]);
  if (!presXml || !relsXml) throw new UnsupportedFileError("This doesn't look like a PowerPoint file.");
  const targets = new Map<string, string>();
  for (const r of Array.from(parse(relsXml).getElementsByTagName("Relationship"))) {
    targets.set(r.getAttribute("Id") ?? "", r.getAttribute("Target") ?? "");
  }
  const order = Array.from(parse(presXml).getElementsByTagNameNS("*", "sldId"))
    .map((el) => targets.get(el.getAttribute("r:id") ?? el.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") ?? ""))
    .filter((t): t is string => Boolean(t))
    .map((t) => "ppt/" + t.replace(/^\/?ppt\//, "").replace(/^\.\.\//, ""));

  const slides = await Promise.all(
    order.map(async (path) => {
      const xml = await read(path);
      if (!xml) return "";
      const body = paragraphs(parse(xml));
      // Speaker notes often carry the lecturer's explanation; keep them after the slide text.
      const notesPath = await notesFor(path, read, parse);
      const notes = notesPath ? await read(notesPath) : null;
      const notesText = notes ? paragraphs(parse(notes)).filter((l) => !/^\d+$/.test(l)) : [];
      return [...body, ...(notesText.length ? ["Notes: " + notesText.join(" ")] : [])].join("\n");
    }),
  );

  let figures: SlideFigure[] = [];
  try {
    const perSlide = await Promise.all(order.map((path) => slidePictures(zip, path, read, parse)));
    figures = perSlide.flatMap((blobs, i) =>
      blobs.length ? [{ slide: i + 1, scanned: slides[i].trim().length < 40, render: () => Promise.all(blobs.map((b) => toJpeg(b))) }] : [],
    );
  } catch {
    figures = [];
  }
  return { slides, figures };
}

/** The slide's own pictures (never layout/master ones such as logos), largest first, at most two. */
async function slidePictures(
  zip: import("jszip"),
  slidePath: string,
  read: (p: string) => Promise<string | null>,
  parse: (x: string) => Document,
): Promise<Blob[]> {
  const rels = await read(slidePath.replace(/slides\/(slide\d+\.xml)$/, "slides/_rels/$1.rels"));
  if (!rels) return [];
  const images = Array.from(parse(rels).getElementsByTagName("Relationship"))
    .filter((r) => (r.getAttribute("Type") ?? "").endsWith("/image"))
    .map((r) => "ppt/" + (r.getAttribute("Target") ?? "").replace(/^\.\.\//, ""))
    .filter((p) => /\.(png|jpe?g|gif|bmp|webp)$/i.test(p)); // EMF/WMF/SVG can't be decoded by browsers
  const sized = await Promise.all(
    [...new Set(images)].map(async (p) => {
      const data = await zip.file(p)?.async("blob");
      if (!data || data.size < MIN_BYTES) return null;
      const typed = new Blob([data], { type: mimeFor(p) });
      const bmp = await createImageBitmap(typed).catch(() => null);
      if (!bmp) return null;
      const pixels = bmp.width * bmp.height;
      bmp.close();
      return pixels >= MIN_PIXELS ? { blob: typed, pixels } : null;
    }),
  );
  return sized
    .filter((x): x is { blob: Blob; pixels: number } => x !== null)
    .sort((a, b) => b.pixels - a.pixels)
    .slice(0, 2)
    .map((x) => x.blob);
}

function mimeFor(path: string) {
  const ext = path.split(".").pop()!.toLowerCase();
  return ext === "jpg" ? "image/jpeg" : `image/${ext}`;
}

/** Downscale to at most MAX_WIDTH and encode as JPEG (on white, for transparent PNGs). */
async function toJpeg(blob: Blob): Promise<string> {
  const bmp = await createImageBitmap(blob);
  const scale = Math.min(1, MAX_WIDTH / bmp.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
}

/** Text of each <a:p> paragraph, in order. */
function paragraphs(doc: Document): string[] {
  return Array.from(doc.getElementsByTagNameNS("*", "p"))
    .map((p) =>
      Array.from(p.getElementsByTagNameNS("*", "t"))
        .map((t) => t.textContent ?? "")
        .join(""),
    )
    .map((s) => s.trim())
    .filter(Boolean);
}

async function notesFor(slidePath: string, read: (p: string) => Promise<string | null>, parse: (x: string) => Document): Promise<string | null> {
  const relsPath = slidePath.replace(/slides\/(slide\d+\.xml)$/, "slides/_rels/$1.rels");
  const rels = await read(relsPath);
  if (!rels) return null;
  const rel = Array.from(parse(rels).getElementsByTagName("Relationship")).find((r) => (r.getAttribute("Type") ?? "").endsWith("/notesSlide"));
  const target = rel?.getAttribute("Target");
  return target ? "ppt/" + target.replace(/^\.\.\//, "") : null;
}
