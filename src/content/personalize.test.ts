import { describe, expect, it } from 'vitest';
import { getBand, getGame, personalizeGame } from './index';

describe('personalizeGame', () => {
  it('replaces every [Name] placeholder with the child’s name', () => {
    const game = getGame('A', 1);
    if (!game) throw new Error('missing game');
    const raw = JSON.stringify(game);
    expect(raw).toContain('[Name]');
    const out = JSON.stringify(personalizeGame(game, 'Shuvam'));
    expect(out).not.toMatch(/\[name\]/i);
    expect(out).toContain('Shuvam ne uthaya');
  });

  it('uses the child’s own name on Day 1 for every age group', () => {
    for (const band of ['A', 'B', 'C'] as const) {
      const game = getGame(band, 1);
      if (!game) throw new Error('missing game');
      const lines = personalizeGame(game, 'Ritik').sayThis.join(' ');
      expect(lines, `Band ${band}`).toContain('Ritik ne');
    }
  });

  it('keeps sample names only in the feelings story, which is about another child', () => {
    const SAMPLE = /\b(Aarav|Meera|Riya)\b/;
    for (const band of ['A', 'B', 'C', 'D'] as const) {
      for (const game of getBand(band).games) {
        const text = JSON.stringify(game);
        if (game.id === 'P-C-04') expect(text).toMatch(SAMPLE);
        else expect(text, game.id).not.toMatch(SAMPLE);
      }
    }
  });

  it('never leaves a child’s name in a recorded voice note, which can’t be personalised', () => {
    for (const band of ['A', 'B', 'C', 'D'] as const) {
      for (const game of getBand(band).games) {
        expect(JSON.stringify(game.audioScript), game.id).not.toMatch(/\[name\]/i);
      }
    }
  });

  it('says each game’s safety warning in its voice note, for parents who only listen', () => {
    // Games with no safety line of their own, or where the "last days" point to the chosen games.
    const NOTHING_TO_SAY = /^(none( beyond the standing rule)?\.?|as for the chosen games\.?)$/i;
    // These already say their warning in the middle of the script, in their own words.
    const IN_OWN_WORDS: Record<string, RegExp> = {
      'P-A-06': /no eating raw dough/i,
      'P-A-09': /tape it down/i,
      'P-A-13': /never force-feed/i,
      'P-A-14': /no throwing or lifting high/i,
      'P-A-17': /no rice, lentils or beans/i,
      'P-A-19': /no glass/i,
      'P-B-02': /keep the floor clear/i,
      'P-B-06': /no eating raw dough/i,
      'P-B-07': /never hide/i,
      'P-B-13': /never force-feed/i,
      'P-B-14': /no throwing/i,
      'P-B-17': /within arm's reach/i,
      'P-C-04': /listen first/i,
      'P-C-10': /walk, don't run/i,
      'P-C-13': /never force-feed/i,
      'P-C-18': /no glass/i,
      'P-D-04': /listen closely/i,
      'P-D-14': /everything stops/i,
      'P-D-17': /sit right beside your child/i,
    };
    for (const band of ['A', 'B', 'C', 'D'] as const) {
      for (const game of getBand(band).games) {
        if (NOTHING_TO_SAY.test(game.safety.trim())) continue;
        const own = IN_OWN_WORDS[game.id];
        if (own) expect(game.audioScript.en, game.id).toMatch(own);
        else {
          expect(game.audioScript.en, game.id).toContain('Safety:');
          expect(game.audioScript.hi, game.id).toContain('Dhyaan rahe:');
        }
      }
    }
  });

  it('keeps voice notes within the research’s limit of about 45 seconds', () => {
    // She speaks at about two words a second, so 45 seconds is roughly 100 words.
    for (const band of ['A', 'B', 'C', 'D'] as const) {
      for (const game of getBand(band).games) {
        for (const script of [game.audioScript.hi, game.audioScript.en]) {
          expect(script.split(/\s+/).length, game.id).toBeLessThanOrEqual(100);
        }
      }
    }
  });

  it('does not change the original content', () => {
    const game = getGame('A', 1);
    if (!game) throw new Error('missing game');
    personalizeGame(game, 'Shuvam');
    expect(JSON.stringify(game)).toContain('[Name]');
  });
});
