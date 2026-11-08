// Turns an approved voice script into what the voice model reads. The words must
// never change: only pause cues are added, and safety lines get their own direction.
import { createHash } from 'node:crypto';

export const VOICE_ID = 'en-us-rina';
export const VOICE_MODEL = 'gemini-3.8-flash-tts';
/** Has its own daily limit. English notes use it; the founder approved how it sounds on 8 Nov 2026. */
export const VOICE_MODEL_LITE = 'gemini-3.8-flash-lite-tts';

/** Hindi keeps the better model; English uses Lite, so the two never share a daily limit. */
export const voiceModelFor = (language: 'hi' | 'en') => (language === 'en' ? VOICE_MODEL_LITE : VOICE_MODEL);

/** The same in every file, so she always sounds like one person. */
export const CHARACTER =
  'A warm young Indian mother talking to another parent, like a lively, loving elder sister at home. ' +
  'Very expressive: her voice rises and falls a lot, with real feeling on every line, and you can hear her smile. ' +
  'She does not laugh. Natural Indian pronunciation of Hindi and English words. Unhurried. Never like an announcer.';

export const SAFETY_DIRECTION =
  'The same warm young Indian mother, with natural Indian pronunciation. Now she slows down and turns gently serious: ' +
  'calm, caring and clear, so the parent really takes this in. No smile in her voice here. Not stern, not frightening.';

/** Micro-lessons are a parent tip, not a game: the same warm voice, calmer and a touch slower. */
export const LESSON_DIRECTION: Direction = {
  mood:
    'This is a short tip for the parent, not a game for the child. She speaks one to one, like sharing ' +
    'something useful she learned: warm, encouraging and unhurried, a little calmer than when she leads a game. ' +
    'Clear on the key words, gently pausing at each "…". Never preachy, never like a lecture.',
};

export interface Direction {
  /** How this game should feel, added to her character. */
  mood: string;
  /** Sentences spoken with the safety direction, copied exactly from each script. */
  safety?: { hi?: string; en?: string };
}

export interface Segment {
  text: string;
  style: string;
}

/**
 * Where a finished part is kept. The id changes when the words or direction change,
 * so an old part is never reused by mistake.
 */
export function partFileName(name: string, index: number, segment: Segment, model = VOICE_MODEL) {
  // Parts from the main model keep their original names; any other model gets its own.
  const from = model === VOICE_MODEL ? '' : `${model}\n`;
  const id = createHash('sha256')
    .update(`${from}${segment.style}\n${segment.text}`)
    .digest('hex')
    .slice(0, 10);
  return `${name}.${index}.${id}.wav`;
}

const addOpeningPause = (text: string) => text.replace(/^(.*?[.!?])\s+/s, '$1 <short pause> ');

/** Splits a script around its safety sentence and adds the direction for each part. */
export function planSegments(script: string, direction: Direction, language: 'hi' | 'en'): Segment[] {
  const text = script.trim();
  const style = `${CHARACTER} ${direction.mood}`;
  // Added safety lines close the script and always open with the same words.
  const closing = /(?:Dhyaan rahe|Safety): (?:(?!Dhyaan rahe: |Safety: ).)*$/s.exec(text)?.[0];
  const safety = direction.safety?.[language] ?? closing;
  if (!safety) return [{ text: addOpeningPause(text), style }];

  const at = text.indexOf(safety);
  if (at < 0) throw new Error(`Safety sentence isn't in the script: "${safety}"`);
  const before = text.slice(0, at).trim();
  const after = text.slice(at + safety.length).trim();
  return [
    ...(before ? [{ text: addOpeningPause(before), style }] : []),
    { text: safety, style: SAFETY_DIRECTION },
    ...(after ? [{ text: after, style }] : []),
  ];
}

/** What's actually spoken, with cues removed and spacing evened out. */
export const spokenWords = (text: string) =>
  text
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Throws unless the parts, cues aside, are exactly the approved script. */
export function assertWordsUnchanged(script: string, segments: Segment[]) {
  const spoken = spokenWords(segments.map((s) => s.text).join(' '));
  if (spoken !== spokenWords(script)) {
    throw new Error(`Voice text differs from the script.\nScript: ${script}\nVoice: ${spoken}`);
  }
}

/** Words alone, in small letters, ready to compare a transcript with a script. */
export const wordsToCompare = (text: string): string[] =>
  spokenWords(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

/** How closely two word lists match, in order, allowing for a transcript's small slips. */
export function wordMatch(script: string[], heard: string[]) {
  const row = Array.from({ length: heard.length + 1 }, () => 0);
  const table = [row, ...script.map(() => [...row])];
  script.forEach((word, i) => {
    heard.forEach((other, j) => {
      const here = table[i + 1] as number[];
      const above = table[i] as number[];
      here[j + 1] =
        word === other ? (above[j] as number) + 1 : Math.max(above[j + 1] as number, here[j] as number);
    });
  });
  const missing: string[] = [];
  const extra: string[] = [];
  let i = script.length;
  let j = heard.length;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && script[i - 1] === heard[j - 1]) {
      i -= 1;
      j -= 1;
    } else if (j > 0 && (i === 0 || (table[i]?.[j - 1] ?? 0) >= (table[i - 1]?.[j] ?? 0))) {
      extra.unshift(heard[j - 1] as string);
      j -= 1;
    } else {
      missing.unshift(script[i - 1] as string);
      i -= 1;
    }
  }
  const common = table[script.length]?.[heard.length] ?? 0;
  return { score: script.length ? common / script.length : 1, missing, extra };
}

/**
 * The sound alone. WAV files hold labelled chunks, and the voice model adds a
 * C2PA label after the sound: played as audio, that is a burst of loud noise.
 */
export function soundOf(wav: Buffer): Buffer {
  if (wav.toString('ascii', 0, 4) !== 'RIFF') throw new Error('Not a WAV file');
  let at = 12;
  while (at + 8 <= wav.length) {
    const id = wav.toString('ascii', at, at + 4);
    const size = wav.readUInt32LE(at + 4);
    if (id === 'data') return wav.subarray(at + 8, Math.min(at + 8 + size, wav.length));
    at += 8 + size + (size % 2);
  }
  throw new Error('The WAV file has no sound in it');
}

/** Joins 16-bit mono WAV files with a short breath of silence between parts. */
export function joinWavs(wavs: Buffer[], sampleRate = 24_000, gapSeconds = 0.45): Buffer {
  const HEADER = 44;
  const gap = Buffer.alloc(Math.round(sampleRate * gapSeconds) * 2);
  const parts = wavs.flatMap((wav, i) => (i === 0 ? [soundOf(wav)] : [gap, soundOf(wav)]));
  const pcm = Buffer.concat(parts);
  const header = Buffer.alloc(HEADER);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}
