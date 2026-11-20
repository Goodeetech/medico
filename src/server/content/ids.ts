import { createHash } from "node:crypto";

/** Name-based UUID (v5 layout, SHA-1) in MEDICO's namespace: same name → same ID, so re-saves update in place. */
export function stableId(name: string): string {
  const h = createHash("sha1").update(`medico:${name}`).digest();
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString("hex");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
}
