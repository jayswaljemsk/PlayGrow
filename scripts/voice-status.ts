// Shows where every voice note stands: made, checked, uploaded, or still to make.
//   npx tsx scripts/voice-status.ts            compares with the live audio bucket
//   npx tsx scripts/voice-status.ts --offline  local files only
// Live copies are compared byte for byte using the bucket's checksum.
// Keeps voice-output clean: once a note is live and identical to its MP3, its WAV and
// parts are deleted, so only MP3s remain for finished notes. Each run also redraws the
// tracker PDF at D:\PlayGrow\voice-tracker.pdf.
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { DIRECTIONS } from './voice-directions';
import { LESSON_DIRECTION, partFileName, planSegments, voiceModelFor } from './voice-plan';
import {
  countByState,
  type Expected,
  fileHashes,
  type Language,
  type LiveFile,
  type LocalFile,
  makingOrder,
  nextBatch,
  STATE_LABELS,
  type VoiceState,
  type VoiceStatus,
  voiceStatus,
} from './voice-status-plan';
import { trackerHtml, writeTrackerPdf } from './voice-tracker';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'voice-output');
const PARTS = join(OUT, 'parts');
const CONTENT = join(ROOT, 'src/content/generated');
const LANGUAGES: Language[] = ['hi', 'en'];
/**
 * Free tier: 10 requests a day per key for each voice model, Hindi on 3.8 Flash TTS and English
 * on 3.8 Flash Lite TTS, with two keys (AI Studio, 8 Nov 2026). So each language gets 20 a day.
 */
const DAILY_REQUESTS = 20;

interface Game {
  id: string;
  audioScript: Record<Language, string>;
}

const games: Game[] = ['a', 'b', 'c', 'd'].flatMap(
  (band) => JSON.parse(readFileSync(join(CONTENT, `band-${band}.json`), 'utf8')).games as Game[],
);
const shared = JSON.parse(readFileSync(join(CONTENT, 'shared.json'), 'utf8')) as {
  lessonAudioApproved: boolean;
  microLessons: { id: string; day: number; audioScript?: Record<Language, string> }[];
};
const lessons = shared.microLessons;
/** ML1 in the script pack is ML01 as a file. */
const lessonFile = (id: string) => `ML${id.replace(/^ML/, '').padStart(2, '0')}`;

function expected(): Expected[] {
  const gameNotes = games.flatMap((game) =>
    LANGUAGES.map((language): Expected => {
      const makeable = Boolean(DIRECTIONS[game.id] && game.audioScript[language]?.trim());
      return {
        name: `${game.id}-${language}`,
        language,
        kind: 'game',
        day: Number(game.id.slice(-2)),
        makeable,
        ...(makeable ? {} : { blocker: 'no-direction' as const }),
      };
    }),
  );
  // Micro-lessons can be made once their spoken scripts are written and marked APPROVED.
  const lessonNotes = lessons.flatMap((lesson) =>
    LANGUAGES.map((language): Expected => {
      const makeable = shared.lessonAudioApproved && Boolean(lesson.audioScript?.[language]?.trim());
      return {
        name: `${lessonFile(lesson.id)}-${language}`,
        language,
        kind: 'lesson',
        day: lesson.day,
        makeable,
        ...(makeable ? {} : { blocker: 'no-script' as const }),
      };
    }),
  );
  return [...gameNotes, ...lessonNotes];
}

function localFiles(): Map<string, LocalFile> {
  const files = new Map<string, LocalFile>();
  if (!existsSync(OUT)) return files;
  for (const file of readdirSync(OUT)) {
    const match = /^(.+)\.(mp3|wav)$/.exec(file);
    if (!match) continue;
    const [, name = '', type] = match;
    const entry = files.get(name) ?? { wav: false };
    if (type === 'wav') entry.wav = true;
    else {
      const data = readFileSync(join(OUT, file));
      entry.mp3 = { bytes: data.length, ...fileHashes(data) };
    }
    files.set(name, entry);
  }
  return files;
}

/** The bucket the deployed app plays from. */
function bucketUrl(): string {
  const file = join(ROOT, '.env.production.local');
  const lines = existsSync(file) ? readFileSync(file, 'utf8').split(/\r?\n/) : [];
  const value = (name: string) =>
    lines
      .find((l) => l.startsWith(`${name}=`))
      ?.slice(name.length + 1)
      .trim()
      .replace(/\/$/, '');
  const audio = value('VITE_AUDIO_BASE_URL');
  if (audio?.startsWith('http')) return audio;
  const supabase = value('VITE_SUPABASE_URL');
  if (!supabase) throw new Error('VITE_SUPABASE_URL is missing from .env.production.local (use --offline)');
  return `${supabase}/storage/v1/object/public/audio`;
}

async function liveFiles(names: string[]): Promise<Map<string, LiveFile>> {
  const base = bucketUrl();
  const live = new Map<string, LiveFile>();
  const queue = [...names];
  const worker = async () => {
    for (let name = queue.shift(); name; name = queue.shift()) {
      const response = await fetch(`${base}/${name}.mp3`, { method: 'HEAD' });
      if (response.status === 200) {
        const modified = response.headers.get('last-modified');
        live.set(name, {
          bytes: Number(response.headers.get('content-length') ?? 0),
          etag: response.headers.get('etag') ?? '',
          ...(modified ? { uploaded: new Date(modified).toISOString().slice(0, 10) } : {}),
        });
      } else if (response.status === 400 || response.status === 404) {
        live.set(name, null);
      } else {
        throw new Error(`The audio bucket answered ${response.status} for ${name}.mp3`);
      }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  return live;
}

/** Problems voice-check.ts found in its last run. */
function checkProblems(): Map<string, string[]> {
  const file = join(OUT, 'check-report.json');
  if (!existsSync(file)) return new Map();
  const report = JSON.parse(readFileSync(file, 'utf8')) as { name: string; problems: string[] }[];
  return new Map(report.filter((r) => r.problems.length > 0).map((r) => [r.name, r.problems]));
}

/** Requests the voice tool still needs for a note; parts already made are reused. */
function requestsFor(name: string): number {
  const [, id = '', language] = /^(P-[A-D]-\d{2}|ML\d{2})-(hi|en)$/.exec(name) ?? [];
  const lang = language as Language;
  const lesson = lessons.find((l) => lessonFile(l.id) === id);
  const script = lesson ? lesson.audioScript?.[lang] : games.find((g) => g.id === id)?.audioScript[lang];
  const direction = lesson ? LESSON_DIRECTION : DIRECTIONS[id];
  if (!script || !direction) return 0;
  return planSegments(script, direction, lang).filter(
    (segment, index) => !existsSync(join(PARTS, partFileName(name, index, segment, voiceModelFor(lang)))),
  ).length;
}

/** Deletes the WAV and parts of notes that are live and match their MP3. Returns how many were tidied. */
function tidy(statuses: VoiceStatus[]): number {
  const done = new Set(statuses.filter((s) => s.state === 'live' && !s.noLocalCopy).map((s) => s.name));
  const parts = existsSync(PARTS) ? readdirSync(PARTS) : [];
  let tidied = 0;
  for (const name of done) {
    const leftovers = [
      join(OUT, `${name}.wav`),
      ...parts.filter((p) => p.startsWith(`${name}.`)).map((p) => join(PARTS, p)),
    ].filter((f) => existsSync(f));
    for (const file of leftovers) rmSync(file);
    if (leftovers.length > 0) tidied += 1;
  }
  return tidied;
}

const pad = (text: string | number, width: number) => String(text).padEnd(width);
const padLeft = (text: string | number, width: number) => String(text).padStart(width);

function printTable(statuses: VoiceStatus[]) {
  const hi = countByState(statuses, 'hi');
  const en = countByState(statuses, 'en');
  console.log(`${pad('', 24)}${padLeft('Hindi', 7)}${padLeft('English', 9)}`);
  for (const state of Object.keys(STATE_LABELS) as VoiceState[]) {
    if (hi[state] + en[state] === 0) continue;
    console.log(`${pad(STATE_LABELS[state], 24)}${padLeft(hi[state], 7)}${padLeft(en[state], 9)}`);
  }
}

function printList(title: string, items: VoiceStatus[], note: (s: VoiceStatus) => string = () => '') {
  if (items.length === 0) return;
  console.log(`\n${title} (${items.length})`);
  for (const item of items) console.log(`  ${pad(item.name, 11)}${note(item)}`);
}

async function main() {
  const offline = process.argv.includes('--offline');
  const all = expected();
  const live = offline ? undefined : await liveFiles(all.map((e) => e.name));
  const statuses = voiceStatus(all, localFiles(), live);
  const problems = checkProblems();
  const of = (state: VoiceState) => statuses.filter((s) => s.state === state);
  const flag = (s: VoiceStatus) => {
    const found = problems.get(s.name);
    return found ? `checker flagged: ${found.join(', ')}` : '';
  };

  const liveCount = of('live').length;
  const made = statuses.filter((s) => !['make', 'no-direction', 'no-script'].includes(s.state)).length;
  console.log(
    `Voice notes: ${made} of ${statuses.length} made, ${offline ? 'bucket not checked (--offline)' : `${liveCount} live`}\n`,
  );
  printTable(statuses);

  printList(
    'Upload again: local copy differs from the live one',
    of('changed'),
    (s) => `live since ${s.uploaded}`,
  );
  printList('Ready to upload (Supabase → Storage → audio)', of('upload'), flag);
  printList('Needs MP3: run scripts/voice-mp3.ps1', of('convert'), flag);
  printList(
    'Live with no local copy',
    of('live').filter((s) => s.noLocalCopy),
    (s) => `uploaded ${s.uploaded}`,
  );

  // Hindi and English use different voice models, so each has its own day's budget.
  const batches = LANGUAGES.map((language) =>
    nextBatch(
      of('make')
        .filter((s) => s.language === language)
        .sort(makingOrder)
        .map((s) => ({ ...s, requests: requestsFor(s.name) })),
      DAILY_REQUESTS,
    ),
  );
  for (const [i, batch] of batches.entries()) {
    if (batch.length === 0) continue;
    const used = batch.reduce((sum, s) => sum + s.requests, 0);
    const label = LANGUAGES[i] === 'hi' ? 'Hindi' : 'English';
    console.log(`\nNext ${label} to make, by pilot day (${used} of ${DAILY_REQUESTS} daily requests)`);
    for (const s of batch) console.log(`  ${pad(s.name, 11)}day ${pad(s.day, 3)}${s.requests} request(s)`);
  }
  const both = batches.flat();
  if (both.length > 0) {
    console.log(`\nOne command makes both; each language stops on its own when its limit is reached:`);
    console.log(`  npx tsx scripts/voice-notes.ts ${both.map((s) => s.name).join(' ')}`);
  }

  if (!offline) {
    // Only written after a live check, so the marks always match what the app plays.
    const pdf = join(ROOT, '..', 'voice-tracker.pdf');
    try {
      await writeTrackerPdf(trackerHtml(statuses, new Date()), pdf);
      console.log(`\nTracker updated: ${pdf}`);
    } catch (err) {
      console.log(`\nTracker PDF not updated: ${(err as Error).message}`);
    }
    const tidied = tidy(statuses);
    if (tidied > 0)
      console.log(`\nTidied: removed the WAV and parts of ${tidied} live note(s); their MP3s stay.`);
  }

  const noDirection = [...new Set(of('no-direction').map((s) => s.name.slice(0, 6)))];
  if (noDirection.length > 0) {
    console.log(`\nGames still needing a voice direction in voice-directions.ts (${noDirection.length})`);
    console.log(`  ${noDirection.join(' ')}`);
  }
  if (of('no-script').length > 0) {
    console.log(`\nMicro-lessons: ${of('no-script').length} notes wait for an approved voice script`);
  }
}

main().catch((err: Error) => {
  console.error(`Stopped: ${err.message}`);
  process.exit(1);
});
