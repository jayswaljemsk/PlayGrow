// Makes voice notes with the voice model, only for the files named:
//   npx tsx scripts/voice-notes.ts P-A-02-hi P-A-04-hi
// Files already made are skipped unless --redo is given. Needs GEMINI_API_KEY in .env.local;
// a second key, GEMINI_API_KEY_SUPPORT, takes over when the first reaches its daily limit.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DIRECTIONS } from './voice-directions';
import { assertWordsUnchanged, joinWavs, planSegments, VOICE_ID, VOICE_MODEL } from './voice-plan';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'voice-output');
const PARTS = join(OUT, 'parts');
// The free tier allows 3 requests a minute.
const REQUEST_GAP_MS = 21_000;
/** Changes when the words or direction change, so an old part is never reused by mistake. */
const partId = (text: string, style: string) =>
  createHash('sha256').update(`${style}\n${text}`).digest('hex').slice(0, 10);

/** The keys to use, in order. Only their names are ever printed. */
function apiKeys(): { name: string; key: string }[] {
  const lines = readFileSync(join(ROOT, '.env.local'), 'utf8').split(/\r?\n/);
  const keys = ['GEMINI_API_KEY', 'GEMINI_API_KEY_SUPPORT']
    .map((name) => ({
      name,
      key:
        lines
          .find((l) => l.startsWith(`${name}=`))
          ?.slice(name.length + 1)
          .trim() ?? '',
    }))
    .filter((k) => k.key);
  if (keys.length === 0) throw new Error('GEMINI_API_KEY is missing from .env.local');
  return keys;
}

const isDailyLimit = (err: unknown) =>
  /^429\b/.test((err as Error).message) && /per day/i.test((err as Error).message);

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
async function speak(key: string, text: string, style: string): Promise<Buffer> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await speakOnce(key, text, style);
    } catch (err) {
      const message = (err as Error).message;
      const limited = /^(429|500|503)\b/.test(message);
      // The daily limit won't lift by waiting, so stop straight away.
      if (!limited || /per day/i.test(message) || attempt >= 6) throw err;
      const wait = 30 * attempt;
      console.log(`  Waiting ${wait} sec: ${message.slice(0, 90)}`);
      await sleep(wait * 1000);
    }
  }
}

async function speakOnce(key: string, text: string, style: string): Promise<Buffer> {
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: VOICE_MODEL,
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
    error?: { status?: string; message?: string };
    steps?: { type: string; content?: { type: string; data?: string }[] }[];
  };
  if (!response.ok) {
    throw new Error(`${response.status} ${body.error?.status}: ${body.error?.message?.slice(0, 200)}`);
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
  const phase1 = Object.keys(DIRECTIONS).flatMap((id) => [`${id}-hi`, `${id}-en`]);
  const named = args.filter((a) => !a.startsWith('--'));
  const names = args.includes('--written') ? phase1 : named;
  if (names.length === 0) throw new Error('Name the files to make, such as P-A-02-hi, or use --written');

  // Check every file before spending anything on the first.
  const jobs = names.map((name) => {
    const match = /^(P-[A-D]-\d{2})-(hi|en)$/.exec(name);
    if (!match) throw new Error(`Not a voice note name: ${name}`);
    const [, gameId = '', language] = match;
    const direction = DIRECTIONS[gameId];
    if (!direction) throw new Error(`No direction written yet for ${gameId}`);
    const script = loadScript(gameId, language as 'hi' | 'en');
    const segments = planSegments(script, direction, language as 'hi' | 'en');
    assertWordsUnchanged(script, segments);
    return { name, segments };
  });

  mkdirSync(PARTS, { recursive: true });
  const keys = apiKeys();
  let using = 0;
  let spoke = false;
  console.log(`Using ${keys[0]?.name}${keys.length > 1 ? `, then ${keys[1]?.name}` : ''}`);
  /** One part, moving to the next key when this one has run out for the day. */
  const say = async (text: string, style: string): Promise<Buffer> => {
    for (;;) {
      const current = keys[using];
      if (!current) throw new Error('Every key has reached its daily limit');
      try {
        return await speak(current.key, text, style);
      } catch (err) {
        if (!isDailyLimit(err) || using + 1 >= keys.length) throw err;
        using += 1;
        console.log(`  ${current.name} is used up for today; switching to ${keys[using]?.name}`);
      }
    }
  };
  for (const { name, segments } of jobs) {
    const file = join(OUT, `${name}.wav`);
    // Once checked, only the MP3 is kept, and that still counts as made.
    if ((existsSync(file) || existsSync(join(OUT, `${name}.mp3`))) && !redo) {
      console.log(`${name}: already made, skipped`);
      continue;
    }
    // Each finished part is kept, so hitting a limit halfway through a note wastes nothing.
    const parts: Buffer[] = [];
    for (const [index, segment] of segments.entries()) {
      const partFile = join(PARTS, `${name}.${index}.${partId(segment.text, segment.style)}.wav`);
      if (existsSync(partFile) && !redo) {
        parts.push(readFileSync(partFile));
        continue;
      }
      if (spoke) await sleep(REQUEST_GAP_MS);
      const part = await say(segment.text, segment.style);
      spoke = true;
      writeFileSync(partFile, part);
      parts.push(part);
    }
    const wav = joinWavs(parts);
    writeFileSync(file, wav);
    console.log(`${name}: ${((wav.length - 44) / 48_000).toFixed(1)} sec, ${segments.length} part(s)`);
  }
}

main().catch((err: Error) => {
  console.error(`Stopped: ${err.message}`);
  process.exit(1);
});
