// Makes voice notes with the voice model, only for the files named:
//   npx tsx scripts/voice-notes.ts P-A-02-hi P-A-04-hi ML01-en
// Files already made are skipped unless --redo is given. Needs GEMINI_API_KEY in .env.local;
// GEMINI_API_KEY_* entries take over in order when a project's daily limit is reached.
// Keys in the same Google project share quota.
// Hindi uses the main voice model and English the Lite one. Each has its own daily limit, so
// when one runs out its remaining notes are skipped and the other language carries on.
//   --trial  write to voice-output/trials, so a test never replaces a real note
//   --pending  queue all approved notes, Hindi first, then by pilot day
//   --dry-run  show missing parts and key names without calling Gemini or writing files
//   --original-keys  use only GEMINI_API_KEY and GEMINI_API_KEY_SUPPORT
//   --new-keys  use only the later GEMINI_API_KEY_* entries
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DIRECTIONS } from './voice-directions';
import {
  assertWordsUnchanged,
  joinWavs,
  LESSON_DIRECTION,
  partFileName,
  planSegments,
  VOICE_ID,
  voiceModelFor,
} from './voice-plan';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'voice-output', ...(process.argv.includes('--trial') ? ['trials'] : []));
const PARTS = join(OUT, 'parts');
// The free tier allows 3 requests a minute.
const REQUEST_GAP_MS = 21_000;
const DAILY_REQUESTS_PER_KEY_MODEL = 10;
const requestsToday = new Map<string, number>();

/** The keys to use, in order. Only their names are ever printed. */
function apiKeys(): { name: string; key: string }[] {
  const lines = readFileSync(join(ROOT, '.env.local'), 'utf8').split(/\r?\n/);
  const entries = lines.flatMap((line) => {
    const match = /^\s*(GEMINI_API_KEY(?:_[A-Z0-9_]+)?)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match) return [];
    const [, name = '', raw = ''] = match;
    const quote = raw.charAt(0);
    const quoteEnd = raw.indexOf(quote, 1);
    if ((quote === '"' || quote === "'") && quoteEnd < 0) {
      throw new Error(`Unclosed quote for ${name} in .env.local`);
    }
    const key =
      raw.startsWith('"') || raw.startsWith("'") ? raw.slice(1, quoteEnd) : raw.replace(/\s+#.*$/, '').trim();
    return key ? [{ name, key }] : [];
  });
  const priority = (name: string) =>
    name === 'GEMINI_API_KEY' ? 0 : name === 'GEMINI_API_KEY_SUPPORT' ? 1 : 2;
  const originalOnly = process.argv.includes('--original-keys');
  const newOnly = process.argv.includes('--new-keys');
  if (originalOnly && newOnly) throw new Error('Choose either --original-keys or --new-keys');
  const seen = new Set<string>();
  const keys = entries
    .filter(({ name }) => (originalOnly ? priority(name) < 2 : newOnly ? priority(name) === 2 : true))
    .sort((a, b) => priority(a.name) - priority(b.name))
    .filter(({ key }) => {
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  if (keys.length === 0) throw new Error('No selected Gemini API keys found in .env.local');
  return keys;
}

class VoiceApiError extends Error {
  constructor(
    readonly status: number,
    readonly daily: boolean,
    message: string,
  ) {
    super(`${status} ${message}`);
  }
}

const isDailyLimit = (err: unknown) => err instanceof VoiceApiError && err.daily;

/** A micro-lesson's approved spoken script; ML01 here is ML1 in the script pack. */
function loadLessonScript(fileId: string, language: 'hi' | 'en'): string {
  const shared = JSON.parse(readFileSync(join(ROOT, 'src/content/generated/shared.json'), 'utf8')) as {
    lessonAudioApproved: boolean;
    microLessons: { id: string; audioScript?: { hi: string; en: string } }[];
  };
  const id = `ML${Number(fileId.slice(2))}`;
  const lesson = shared.microLessons.find((m) => m.id === id);
  if (!lesson?.audioScript) throw new Error(`${fileId} has no voice script yet`);
  if (!shared.lessonAudioApproved) throw new Error('Micro-lesson voice scripts are not marked APPROVED yet');
  return lesson.audioScript[language];
}

function loadScript(gameId: string, language: 'hi' | 'en'): string {
  const band = gameId.split('-')[1]?.toLowerCase();
  const file = join(ROOT, 'src/content/generated', `band-${band}.json`);
  const games = JSON.parse(readFileSync(file, 'utf8')).games as {
    id: string;
    audioScript: { hi: string; en: string };
  }[];
  const game = games.find((g) => g.id === gameId);
  if (!game) throw new Error(`No game called ${gameId}`);
  return game.audioScript[language];
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Waits out Google's limits instead of failing, since its free limit isn't published. */
async function speak(model: string, key: string, text: string, style: string): Promise<Buffer> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await speakOnce(model, key, text, style);
    } catch (err) {
      const message = (err as Error).message;
      const limited = /^(429|500|503)\b/.test(message);
      // The daily limit won't lift by waiting, so stop straight away.
      if (!limited || isDailyLimit(err) || attempt >= 6) throw err;
      const wait = 30 * attempt;
      console.log(`  Waiting ${wait} sec: ${message.slice(0, 90)}`);
      await sleep(wait * 1000);
    }
  }
}

async function speakOnce(model: string, key: string, text: string, style: string): Promise<Buffer> {
  const budgetKey = `${model}:${key}`;
  const used = requestsToday.get(budgetKey) ?? 0;
  if (used >= DAILY_REQUESTS_PER_KEY_MODEL) {
    throw new VoiceApiError(429, true, 'Local daily request cap reached');
  }
  // Count attempts, including failures, so retries cannot exceed the configured cap.
  requestsToday.set(budgetKey, used + 1);
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    signal: AbortSignal.timeout(120_000),
    headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      input: [
        {
          type: 'user_input',
          content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style }] }],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: { speech_config: [{ voice: VOICE_ID }] },
    }),
  });
  const body = (await response.json()) as {
    error?: { status?: string; message?: string; details?: unknown };
    steps?: { type: string; content?: { type: string; data?: string }[] }[];
  };
  if (!response.ok) {
    const details = JSON.stringify(body.error ?? {});
    const daily = response.status === 429 && /per[\s_-]*day|daily/i.test(details);
    const message = `${body.error?.status}: ${body.error?.message ?? 'Request failed'}`.replaceAll(
      key,
      '[redacted]',
    );
    throw new VoiceApiError(response.status, daily, message.slice(0, 240));
  }
  const audio = body.steps
    ?.filter((s) => s.type === 'model_output')
    .flatMap((s) => s.content ?? [])
    .find((c) => c.type === 'audio');
  if (!audio?.data) throw new Error('The response had no audio');
  return Buffer.from(audio.data, 'base64');
}

async function main() {
  const args = process.argv.slice(2);
  const redo = args.includes('--redo');
  const dryRun = args.includes('--dry-run');
  const allowed = new Set([
    '--redo',
    '--trial',
    '--written',
    '--pending',
    '--dry-run',
    '--original-keys',
    '--new-keys',
  ]);
  for (const arg of args) {
    if (arg.startsWith('--') && !allowed.has(arg)) throw new Error(`Unknown option: ${arg}`);
  }
  const phase1 = Object.keys(DIRECTIONS).flatMap((id) => [`${id}-hi`, `${id}-en`]);
  const named = args.filter((a) => !a.startsWith('--'));
  const shared = args.includes('--pending')
    ? (JSON.parse(readFileSync(join(ROOT, 'src/content/generated/shared.json'), 'utf8')) as {
        lessonAudioApproved: boolean;
        microLessons: { id: string; day: number; audioScript?: { hi: string; en: string } }[];
      })
    : undefined;
  const pending = shared
    ? [
        ...Object.keys(DIRECTIONS).map((id) => ({ id, day: Number(id.slice(-2)), lesson: false })),
        ...(shared.lessonAudioApproved
          ? shared.microLessons
              .filter((m) => m.audioScript)
              .map((m) => ({
                id: `ML${Number(m.id.slice(2)).toString().padStart(2, '0')}`,
                day: m.day,
                lesson: true,
              }))
          : []),
      ].sort((a, b) => a.day - b.day || Number(b.lesson) - Number(a.lesson) || a.id.localeCompare(b.id))
    : [];
  const names = [
    ...new Set(
      args.includes('--pending')
        ? (['hi', 'en'] as const).flatMap((language) => pending.map(({ id }) => `${id}-${language}`))
        : args.includes('--written')
          ? phase1
          : named,
    ),
  ];
  if (names.length === 0) throw new Error('Name the files to make, such as P-A-02-hi, or use --written');

  // Check every file before spending anything on the first.
  const jobs = names.map((name) => {
    const match = /^(P-[A-D]-\d{2}|ML\d{2})-(hi|en)$/.exec(name);
    if (!match) throw new Error(`Not a voice note name: ${name}`);
    const [, id = '', language] = match;
    const lesson = id.startsWith('ML');
    const direction = lesson ? LESSON_DIRECTION : DIRECTIONS[id];
    if (!direction) throw new Error(`No direction written yet for ${id}`);
    const script = lesson
      ? loadLessonScript(id, language as 'hi' | 'en')
      : loadScript(id, language as 'hi' | 'en');
    const segments = planSegments(script, direction, language as 'hi' | 'en');
    assertWordsUnchanged(script, segments);
    return { name, segments, model: voiceModelFor(language as 'hi' | 'en') };
  });

  const keys = apiKeys();
  console.log(`Using ${keys.map((k) => k.name).join(', then ')} (quota is per project)`);
  if (dryRun) {
    let requests = 0;
    let notes = 0;
    for (const { name, segments, model } of jobs) {
      if (!redo && ['wav', 'mp3'].some((ext) => existsSync(join(OUT, `${name}.${ext}`)))) continue;
      const missing = segments.filter(
        (segment, index) => redo || !existsSync(join(PARTS, partFileName(name, index, segment, model))),
      ).length;
      requests += missing;
      notes++;
      console.log(`${name}: ${missing} request(s), ${segments.length - missing} cached part(s), ${model}`);
    }
    console.log(`Dry run: ${notes} unfinished note(s), ${requests} missing part(s). No API requests made.`);
    return;
  }
  mkdirSync(PARTS, { recursive: true });
  /** Which key each model is on; a model is done for the day once it passes the last key. */
  const using = new Map<string, number>();
  const usedUp = new Set<string>();
  const skipped: string[] = [];
  let spoke = false;
  if (OUT !== join(ROOT, 'voice-output')) console.log(`Writing to ${OUT}`);
  /** One part, moving to the next key when this one has run out for the day. */
  const say = async (model: string, text: string, style: string): Promise<Buffer | undefined> => {
    for (;;) {
      const at = using.get(model) ?? 0;
      const current = keys[at];
      if (!current) return undefined;
      try {
        return await speak(model, current.key, text, style);
      } catch (err) {
        if (!isDailyLimit(err)) throw err;
        using.set(model, at + 1);
        const next = keys[at + 1];
        console.log(
          `  ${current.name} is used up for ${model} today${next ? `; switching to ${next.name}` : ''}`,
        );
      }
    }
  };
  for (const { name, segments, model } of jobs) {
    if (usedUp.has(model)) {
      skipped.push(name);
      continue;
    }
    const file = join(OUT, `${name}.wav`);
    // Once checked, only the MP3 is kept, and that still counts as made.
    if ((existsSync(file) || existsSync(join(OUT, `${name}.mp3`))) && !redo) {
      console.log(`${name}: already made, skipped`);
      continue;
    }
    // Each finished part is kept, so hitting a limit halfway through a note wastes nothing.
    const parts: Buffer[] = [];
    for (const [index, segment] of segments.entries()) {
      const partFile = join(PARTS, partFileName(name, index, segment, model));
      if (existsSync(partFile) && !redo) {
        parts.push(readFileSync(partFile));
        continue;
      }
      if (spoke) await sleep(REQUEST_GAP_MS);
      const part = await say(model, segment.text, segment.style);
      if (!part) break;
      spoke = true;
      writeFileSync(partFile, part);
      parts.push(part);
    }
    if (parts.length < segments.length) {
      usedUp.add(model);
      skipped.push(name);
      console.log(`Every key is used up for ${model} today; its remaining notes wait for tomorrow.`);
      continue;
    }
    const wav = joinWavs(parts);
    writeFileSync(file, wav);
    console.log(`${name}: ${((wav.length - 44) / 48_000).toFixed(1)} sec, ${segments.length} part(s)`);
  }
  if (skipped.length > 0) console.log(`Not made today (limit reached): ${skipped.join(' ')}`);
}

main().catch((err: Error) => {
  console.error(`Stopped: ${err.message}`);
  process.exit(1);
});
