/**
 * Read the text of each slide in the browser, so the file itself never has to be uploaded.
 * Supports PDF (via unpdf / pdf.js) and PowerPoint .pptx (via JSZip). The libraries are
 * loaded only when a file is chosen.
 */

export type ExtractedDeck = { slides: string[]; kind: "pdf" | "pptx" };

export class UnsupportedFileError extends Error {}

export async function extractSlides(file: File): Promise<ExtractedDeck> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf") || file.type === "application/pdf") return { kind: "pdf", slides: await fromPdf(file) };
  if (name.endsWith(".pptx")) return { kind: "pptx", slides: await fromPptx(file) };
  if (name.endsWith(".ppt")) throw new UnsupportedFileError("Old .ppt files can't be read. Open it in PowerPoint and save it as .pptx or PDF.");
  throw new UnsupportedFileError("Choose a PDF or PowerPoint (.pptx) file.");
}

async function fromPdf(file: File): Promise<string[]> {
  const { getDocumentProxy, extractText } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
  const { text } = await extractText(pdf, { mergePages: false });
  return text;
}

async function fromPptx(file: File): Promise<string[]> {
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

  return Promise.all(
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
