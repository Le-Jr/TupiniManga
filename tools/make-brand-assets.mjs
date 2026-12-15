// Draws the icon: the kanji 漫 (manga) over a red sun, cut by a blade.
// Requires rsvg-convert. Usage: node tools/make-brand-assets.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";

const out = "assets/images";
mkdirSync(out, { recursive: true });
const kanji = /"漫": "([^"]+)"/.exec(readFileSync("src/theme/kanji.ts", "utf8"))[1];

const glyph = `<path d="${kanji}" fill="#FFFFFF" stroke="#141216" stroke-width="5" paint-order="stroke" transform="translate(212 212) scale(6)"/>`;
const mark = (scale) => `
  <defs>
    <clipPath id="a"><polygon points="-200,-200 1224,-200 1224,380 -200,700"/></clipPath>
    <clipPath id="b"><polygon points="-200,718 1224,398 1224,1224 -200,1224"/></clipPath>
  </defs>
  <g transform="translate(${(1 - scale) * 512} ${(1 - scale) * 512}) scale(${scale})">
    <circle cx="512" cy="512" r="390" fill="#DE1021"/>
    <g transform="translate(22 -5)"><g clip-path="url(#a)">${glyph}</g></g>
    <g clip-path="url(#b)">${glyph}</g>
  </g>`;
const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${body}</svg>`;

const files = {
  icon: svg(`<rect width="1024" height="1024" fill="#141216"/>${mark(1.08)}`),
  "adaptive-foreground": svg(mark(0.74)),
  "splash-icon": svg(mark(1.1)),
};
for (const [name, body] of Object.entries(files))
  execFileSync("rsvg-convert", ["-w", "1024", "-o", `${out}/${name}.png`], { input: body });
