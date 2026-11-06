import { describe, expect, it } from 'vitest';
import { getBand, keepAsideFor, personalizeGame } from '../content';
import type { BandId } from '../content/types';
import { gameMessage, hasOwnSafetyLine, keepAsideMessage, NAME_BLANK, UNDER_THREE_WARNING } from './messages';

const BANDS: BandId[] = ['A', 'B', 'C', 'D'];
const allGames = BANDS.flatMap((id) => getBand(id).games.map((game) => ({ id, game })));
const NAMES = Object.fromEntries(BANDS.map((id) => [id, getBand(id).band.name])) as Record<BandId, string>;

describe('gameMessage', () => {
  it('covers all 80 scripts', () => {
    expect(allGames).toHaveLength(80);
  });

  it.each(allGames.map(({ id, game }) => [game.id, id, game] as const))(
    '%s always carries its safety line and is ready to paste',
    (_scriptId, id, game) => {
      const band = getBand(id).band;
      const message = gameMessage(personalizeGame(game, 'your child'), band);
      expect(message).toContain('⚠ Safety');
      expect(message).toContain(band.standingSafety.replace(/\*\*?(.+?)\*\*?/g, '$1'));
      expect(message).not.toMatch(/\*\*/);
      expect(message).not.toContain('[Name]');
      expect(message).not.toMatch(/⚠ None|^None\.?$/m);
      for (let step = 1; step <= game.steps.length; step++) expect(message).toContain(`${step}. `);
    },
  );
});

describe('hasOwnSafetyLine', () => {
  it.each(['None', 'None.', 'none.', ' None beyond the standing rule. '])('treats "%s" as empty', (text) => {
    expect(hasOwnSafetyLine(text)).toBe(false);
  });

  it('keeps any line that says something more, even if it starts with None', () => {
    expect(
      hasOwnSafetyLine('None. Keep stories gentle. If your child shares a real worry, listen first.'),
    ).toBe(true);
    expect(hasOwnSafetyLine('Nonetheless, stay close.')).toBe(true);
  });

  it('hides no more than the empty wordings across all 80 scripts', () => {
    const hidden = allGames.filter(({ game }) => !hasOwnSafetyLine(game.safety));
    const wordings = new Set(hidden.map(({ game }) => game.safety.trim()));
    expect([...wordings].sort()).toEqual(['None beyond the standing rule.', 'None.']);
    expect(hidden).toHaveLength(12);
    const kept = allGames.find(({ game }) => game.safety.startsWith('None. Keep stories gentle'));
    if (!kept) throw new Error('Expected the gentle-stories safety line to exist');
    expect(gameMessage(kept.game, getBand(kept.id).band)).toContain('Keep stories gentle');
  });
});

describe('founder messages', () => {
  it('leave a clear blank for the child’s name in lines a parent says aloud', () => {
    const game = getBand('A').games[0];
    if (!game) throw new Error('Band A has no games');
    const message = gameMessage(personalizeGame(game, NAME_BLANK), getBand('A').band);
    expect(message).toContain(`${NAME_BLANK} ne uthaya`);
    expect(message).not.toContain('your child ne');
  });
});

describe('keepAsideMessage', () => {
  it.each([1, 8, 15])('lists every age group for the week starting on day %i', (day) => {
    const week = keepAsideFor(day);
    if (!week) throw new Error(`No keep-aside list for day ${day}`);
    const message = keepAsideMessage(week, NAMES);
    for (const name of Object.values(NAMES)) expect(message).toContain(`*${name}:*`);
    expect(message).toContain(UNDER_THREE_WARNING);
    expect(message).not.toMatch(/\*\*/);
  });
});
