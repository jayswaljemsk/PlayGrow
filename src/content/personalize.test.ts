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

  it('does not change the original content', () => {
    const game = getGame('A', 1);
    if (!game) throw new Error('missing game');
    personalizeGame(game, 'Shuvam');
    expect(JSON.stringify(game)).toContain('[Name]');
  });
});
