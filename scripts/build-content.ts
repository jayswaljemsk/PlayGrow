// Builds src/content/generated/*.json from the reviewed markdown scripts in
// content/scripts. Run with `npm run content` (also runs before every build).
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { lessonScheduleProblems } from './check-lessons';
import { parseBandFile, parseIndexFile } from './parse-scripts';

const root = join(import.meta.dirname, '..');
const srcDir = join(root, 'content', 'scripts');
const outDir = join(root, 'src', 'content', 'generated');
mkdirSync(outDir, { recursive: true });

const files = readdirSync(srcDir);
let total = 0;
const built: { id: string; games: { day: number; microLesson: string | null }[] }[] = [];
for (const file of files.filter((f) => /^Band_[A-D]_/.test(f))) {
  const band = parseBandFile(readFileSync(join(srcDir, file), 'utf8'));
  writeFileSync(join(outDir, `band-${band.band.id.toLowerCase()}.json`), `${JSON.stringify(band)}\n`);
  total += band.games.length;
  built.push({ id: band.band.id, games: band.games });
  console.log(`Band ${band.band.id} (${band.band.name}): ${band.games.length} games, status ${band.status}`);
}
const index = files.find((f) => f.startsWith('00_'));
if (!index) throw new Error('Missing 00_Pilot_Scripts_Index.md');
const shared = parseIndexFile(readFileSync(join(srcDir, index), 'utf8'));
writeFileSync(join(outDir, 'shared.json'), `${JSON.stringify(shared)}\n`);
console.log(
  `Shared: ${shared.microLessons.length} micro-lessons, ${shared.keepAside.length} keep-aside weeks`,
);
if (total !== 80) throw new Error(`Expected 80 games, built ${total}`);
const lessonProblems = lessonScheduleProblems(built, shared.microLessons);
if (lessonProblems.length) throw new Error(`Micro-lesson schedule:\n${lessonProblems.join('\n')}`);
