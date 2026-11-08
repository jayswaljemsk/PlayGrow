// Checks finished voice notes without a human ear: measures the sound, then has
// Gemini transcribe each one so it can be compared with the approved script.
//   npx tsx scripts/voice-check.ts            every file in voice-output
//   npx tsx scripts/voice-check.ts P-A-02-hi  just the files named
//   npx tsx scripts/voice-check.ts --trial    the test notes in voice-output/trials
// This catches missing words, spoken cues and damaged audio. It can't judge how
// natural she sounds, so it doesn't replace a person listening.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { soundOf, wordMatch, wordsToCompare } from './voice-plan';

const ROOT = join(import.meta.dirname, '..');
// --trial checks voice-output/trials instead.
const OUT = join(ROOT, 'voice-output', ...(process.argv.includes('--trial') ? ['trials'] : []));
const MODEL = process.env.VOICE_CHECK_MODEL ?? 'gemini-3.5-flash-lite';
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

const key = readFileSync(join(ROOT, '.env.local'), 'utf8')
  .split(/\r?\n/)
  .find((l) => l.startsWith('GEMINI_API_KEY='))
  ?.slice('GEMINI_API_KEY='.length)
  .trim();

function script(name: string): string {
  const lesson = /^ML(\d{2})-(hi|en)$/.exec(name);
  if (lesson) {
    const shared = JSON.parse(readFileSync(join(ROOT, 'src/content/generated/shared.json'), 'utf8')) as {
      microLessons: { id: string; audioScript?: Record<string, string> }[];
    };
    const id = `ML${Number(lesson[1])}`;
    return shared.microLessons.find((m) => m.id === id)?.audioScript?.[lesson[2] ?? ''] ?? '';
  }
  const [, band = '', day = '', language = 'hi'] = /^P-([A-D])-(\d{2})-(hi|en)$/.exec(name) ?? [];
  const file = join(ROOT, 'src/content/generated', `band-${band.toLowerCase()}.json`);
  const games = JSON.parse(readFileSync(file, 'utf8')).games as {
    id: string;
    audioScript: Record<string, string>;
  }[];
  return games.find((g) => g.id === `P-${band}-${day}`)?.audioScript[language] ?? '';
}

function measure(wav: Buffer) {
  const sound = soundOf(wav);
  const samples = new Int16Array(sound.buffer, sound.byteOffset, Math.floor(sound.length / 2));
  let clipped = 0;
  let peak = 0;
  for (const s of samples) {
    const level = Math.abs(s);
    if (level > peak) peak = level;
    if (level >= 32_400) clipped += 1;
  }
  const tail = samples.slice(-Math.round(24_000 * 0.15));
  const tailPeak = tail.reduce((m, s) => Math.max(m, Math.abs(s)), 0);
  return {
    seconds: samples.length / 24_000,
    clipped,
    peak: peak / 32_768,
    endsLoud: tailPeak / 32_768 > 0.5,
  };
}

async function transcribe(wav: Buffer, language: string): Promise<string> {
  const prompt =
    language === 'hi'
      ? 'Transcribe this speech exactly, word for word. It is Hinglish: write Hindi words in Roman letters, as in "Aaj ka khel". Write only what is said. Do not correct or add anything.'
      : 'Transcribe this speech exactly, word for word. Write only what is said. Do not correct or add anything.';
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: 'POST',
        signal: AbortSignal.timeout(120_000),
        headers: { 'x-goog-api-key': key ?? '', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: 'audio/wav', data: wav.toString('base64') } },
              ],
            },
          ],
          generationConfig: { temperature: 0 },
        }),
      },
    );
    const body = (await response.json()) as {
      error?: { message?: string };
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    if (response.ok) return body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join(' ') ?? '';
    if (![429, 500, 503].includes(response.status) || attempt >= 6) {
      throw new Error(`${response.status}: ${body.error?.message?.slice(0, 160)}`);
    }
    await sleep(30_000 * attempt);
  }
}

const named = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const files = named.length
  ? named
  : readdirSync(OUT)
      .filter((f) => f.endsWith('.wav'))
      .map((f) => f.replace('.wav', ''));

const report: Record<string, unknown>[] = [];
// Earlier results for files not checked this time are kept, so the report covers every note.
const reportFile = join(OUT, 'check-report.json');
const earlier = (existsSync(reportFile) ? JSON.parse(readFileSync(reportFile, 'utf8')) : []) as {
  name: string;
}[];
const saveReport = () =>
  writeFileSync(
    reportFile,
    JSON.stringify([...earlier.filter((e) => !files.includes(e.name)), ...report], null, 2),
  );
for (const name of files) {
  const path = join(OUT, `${name}.wav`);
  if (!existsSync(path)) continue;
  const wav = readFileSync(path);
  const stats = measure(wav);
  const language = name.slice(-2);
  let heard: string;
  try {
    heard = await transcribe(wav, language);
  } catch (err) {
    report.push({ name, ...stats, problems: ['not transcribed'] });
    console.log(`${name}: ${stats.seconds.toFixed(1)}s  <-- not transcribed: ${(err as Error).message}`);
    continue;
  }
  const match = wordMatch(wordsToCompare(script(name)), wordsToCompare(heard));
  const cueSpoken = /short pause|long pause|dhyaan rahe dhyaan|<\w/i.test(heard.replace(/dhyaan rahe/gi, ''));
  const problems = [
    stats.clipped > 0 ? `${stats.clipped} clipped` : '',
    stats.endsLoud ? 'ends loud' : '',
    stats.seconds > 50 ? 'too long' : '',
    stats.seconds < 10 ? 'too short' : '',
    cueSpoken ? 'cue spoken' : '',
    match.score < 0.9 ? `words ${Math.round(match.score * 100)}%` : '',
  ].filter(Boolean);
  report.push({
    name,
    ...stats,
    score: match.score,
    missing: match.missing,
    extra: match.extra,
    heard,
    problems,
  });
  console.log(
    `${name}: ${stats.seconds.toFixed(1)}s, words ${Math.round(match.score * 100)}%` +
      `${match.missing.length ? `, missing: ${match.missing.slice(0, 8).join(' ')}` : ''}` +
      `${problems.length ? `  <-- ${problems.join(', ')}` : ''}`,
  );
  saveReport();
  await sleep(4_000);
}
const flagged = report.filter((r) => (r.problems as string[]).length);
console.log(`Checked ${report.length}. Flagged ${flagged.length}.`);
