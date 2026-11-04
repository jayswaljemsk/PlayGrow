// Renders PNG app icons from public/icon.svg. Run after changing the logo:
//   npx tsx scripts/render-icons.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const pub = join(import.meta.dirname, '..', 'public');
const svg = readFileSync(join(pub, 'icon.svg'), 'utf8');
// Maskable: full-bleed background with the mark inside the 80% safe zone.
const maskable = svg
  .replace('rx="18"', 'rx="0"')
  .replace(/<path|<circle/g, (m) => m)
  .replace('<path d="M32 50', '<g transform="translate(6.4 6.4) scale(0.8)"><path d="M32 50')
  .replace('</svg>', '</g></svg>');
const render = (src: string, size: number, file: string) =>
  writeFileSync(join(pub, file), new Resvg(src, { fitTo: { mode: 'width', value: size } }).render().asPng());

render(svg, 192, 'icon-192.png');
render(svg, 512, 'icon-512.png');
render(maskable, 512, 'icon-maskable-512.png');
render(maskable, 180, 'apple-touch-icon.png');
console.log('icons written');
