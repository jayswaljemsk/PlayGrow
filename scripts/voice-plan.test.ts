import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DIRECTIONS } from './voice-directions';
import {
  assertWordsUnchanged,
  CHARACTER,
  joinWavs,
  planSegments,
  SAFETY_DIRECTION,
  soundOf,
  spokenWords,
  wordMatch,
  wordsToCompare,
} from './voice-plan';

const SCRIPT = 'Aaj khel hai! Bachcha dhoondhega. Dhyaan rahe: balcony ke paas nahi. Chaliye shuru!';
const MOOD = { mood: 'Playful.' };

describe('planSegments', () => {
  it('keeps a script without a safety sentence in one part, with a pause after the opening', () => {
    const [only, ...rest] = planSegments('Aaj khel hai! Chaliye.', MOOD, 'hi');
    expect(rest).toEqual([]);
    expect(only?.text).toBe('Aaj khel hai! <short pause> Chaliye.');
    expect(only?.style).toBe(`${CHARACTER} Playful.`);
  });

  it('gives the safety sentence its own calm direction', () => {
    const parts = planSegments(
      SCRIPT,
      { ...MOOD, safety: { hi: 'Dhyaan rahe: balcony ke paas nahi.' } },
      'hi',
    );
    expect(parts.map((p) => p.style === SAFETY_DIRECTION)).toEqual([false, true, false]);
    expect(parts[1]?.text).toBe('Dhyaan rahe: balcony ke paas nahi.');
  });

  it('finds a closing safety line by itself, in either language', () => {
    const hi = planSegments('Aaj khel hai! Dhyaan rahe: sirf badi cheezein lijiye.', MOOD, 'hi');
    expect(hi.at(-1)).toEqual({ text: 'Dhyaan rahe: sirf badi cheezein lijiye.', style: SAFETY_DIRECTION });
    const en = planSegments('A fun game! Safety: big items only.', MOOD, 'en');
    expect(en.at(-1)).toEqual({ text: 'Safety: big items only.', style: SAFETY_DIRECTION });
  });

  it('stops if the safety sentence isn’t really in the script', () => {
    expect(() => planSegments(SCRIPT, { ...MOOD, safety: { hi: 'Something else.' } }, 'hi')).toThrow(
      /isn't in the script/,
    );
  });
});

describe('assertWordsUnchanged', () => {
  it('accepts added cues, and refuses changed words', () => {
    expect(() =>
      assertWordsUnchanged('Aaj khel hai!', [{ text: '<short pause> Aaj khel hai!', style: '' }]),
    ).not.toThrow();
    expect(() => assertWordsUnchanged('Aaj khel hai!', [{ text: 'Aaj game hai!', style: '' }])).toThrow(
      /differs/,
    );
  });

  it('removes cues when reading what’s spoken', () => {
    expect(spokenWords('Wah! <short pause>   Chaliye')).toBe('Wah! Chaliye');
  });
});

describe('wordMatch', () => {
  it('scores a perfect transcript, ignoring capitals and punctuation', () => {
    const script = wordsToCompare('Aaj khel hai! <short pause> Chaliye.');
    expect(wordMatch(script, wordsToCompare('aaj khel hai, chaliye')).score).toBe(1);
  });

  it('names words that were left out or added', () => {
    const result = wordMatch(['one', 'two', 'three', 'four'], ['one', 'three', 'four', 'five']);
    expect(result.score).toBe(0.75);
    expect(result.missing).toEqual(['two']);
    expect(result.extra).toEqual(['five']);
  });
});

describe('every direction written so far', () => {
  it('matches the approved scripts exactly, in both languages', () => {
    for (const [id, direction] of Object.entries(DIRECTIONS)) {
      const band = id.split('-')[1]?.toLowerCase();
      const games = JSON.parse(
        readFileSync(join(import.meta.dirname, `../src/content/generated/band-${band}.json`), 'utf8'),
      ).games as { id: string; audioScript: { hi: string; en: string } }[];
      const game = games.find((g) => g.id === id);
      expect(game, id).toBeDefined();
      for (const language of ['hi', 'en'] as const) {
        const script = game?.audioScript[language] ?? '';
        expect(() => assertWordsUnchanged(script, planSegments(script, direction, language))).not.toThrow();
      }
    }
  });

  it('never asks for a laugh, which sounded forced', () => {
    const all = JSON.stringify(DIRECTIONS);
    expect(all).not.toMatch(/<laugh>/);
  });
});

describe('joinWavs', () => {
  /** A file shaped like the voice model's: a header, the sound, then a label after it. */
  const wav = (samples: number) => {
    const head = Buffer.alloc(44);
    head.write('RIFF', 0);
    head.write('WAVEfmt ', 8);
    head.writeUInt32LE(16, 16);
    head.write('data', 36);
    head.writeUInt32LE(samples * 2, 40);
    const label = Buffer.alloc(8 + 100, 0x7f);
    label.write('C2PA', 0);
    label.writeUInt32LE(100, 4);
    return Buffer.concat([head, Buffer.alloc(samples * 2, 1), label]);
  };

  it('never plays the label as sound, which was heard as a buzz', () => {
    const joined = joinWavs([wav(10), wav(10)], 24_000, 0);
    const sound = joined.subarray(44);
    expect(sound.length).toBe(40);
    expect(sound.every((byte) => byte === 1)).toBe(true);
  });

  it('refuses something that isn’t a WAV file', () => {
    expect(() => soundOf(Buffer.from('not audio at all, just some text here'))).toThrow(/Not a WAV/);
  });

  it('joins the sound with a gap and a correct header', () => {
    const joined = joinWavs([wav(100), wav(50)], 24_000, 0.5);
    const expected = (100 + 12_000 + 50) * 2;
    expect(joined.length).toBe(44 + expected);
    expect(joined.toString('ascii', 0, 4)).toBe('RIFF');
    expect(joined.readUInt32LE(40)).toBe(expected);
    expect(joined.readUInt32LE(24)).toBe(24_000);
  });
});
