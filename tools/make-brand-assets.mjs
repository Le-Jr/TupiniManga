// Draws the icon: a shelf of spines, one of them in seal red.
// Requires rsvg-convert. Usage: node tools/make-brand-assets.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";

const out = "assets/images";
mkdirSync(out, { recursive: true });

const spines = [
  [262, 92, 430, "#1E1E1E"],
  [366, 76, 474, "#5F6B4D"],
  [454, 108, 452, "#8B1E2D"],
  [574, 80, 486, "#1E1E1E"],
];
const mark = (scale) => `
  <g transform="translate(${(1 - scale) * 512} ${(1 - scale) * 512}) scale(${scale})">
    ${spines.map(([x, w, h, c]) => `<rect x="${x}" y="${726 - h}" width="${w}" height="${h}" rx="6" fill="${c}"/>
    <rect x="${x}" y="${726 - h + 72}" width="${w}" height="14" fill="#B89B5E"/>`).join("")}
    <g transform="rotate(14 720 726)">
      <rect x="666" y="290" width="84" height="440" rx="6" fill="#D9D2C5" stroke="#1E1E1E" stroke-width="10"/>
      <rect x="671" y="560" width="74" height="90" fill="#8B1E2D"/>
    </g>
    <rect x="212" y="726" width="600" height="26" fill="#B89B5E"/>
  </g>`;
const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${body}</svg>`;

const files = {
  icon: svg(`<rect width="1024" height="1024" fill="#F7F1E8"/>${mark(1.1)}`),
  "adaptive-foreground": svg(mark(0.8)),
  "splash-icon": svg(`<circle cx="512" cy="512" r="500" fill="#F7F1E8"/>${mark(1)}`),
};
for (const [name, body] of Object.entries(files))
  execFileSync("rsvg-convert", ["-w", "1024", "-o", `${out}/${name}.png`], { input: body });
