// Generates PWA icons from the SVG mark: `node scripts/make-icons.mjs`
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const mark = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${pad ? 0 : 112}" fill="#0b7f7b"/>
  <g transform="translate(${pad ? 96 : 0} ${pad ? 96 : 0}) scale(${pad ? 0.625 : 1})">
    <path d="M128 336V176l72 96 56-72 56 72 72-96v160" fill="none" stroke="#ffffff" stroke-width="38" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;

mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/icon.svg", mark(false));
const out = [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["icon-maskable-512.png", 512, true],
  ["apple-touch-icon.png", 180, true],
];
for (const [name, size, pad] of out) {
  await sharp(Buffer.from(mark(pad))).resize(size, size).png().toFile(`public/icons/${name}`);
}
console.log("icons written");
