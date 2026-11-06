import { describe, expect, it } from 'vitest';
import { getBand, keepAsideFor, personalizeGame } from '../content';
import type { BandId } from '../content/types';
import { gameMessage, keepAsideMessage, UNDER_THREE_WARNING } from './messages';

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
