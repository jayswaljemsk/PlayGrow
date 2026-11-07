import { describe, expect, it } from 'vitest';
import { getBand, getMicroLessons } from './index';
import type { BandId } from './types';

const games = (['A', 'B', 'C', 'D'] as BandId[]).flatMap((id) => getBand(id).games);
/** Everything a parent can read or hear for a game. */
const parentText = (game: (typeof games)[number]) =>
  JSON.stringify([
    game.title,
    game.materials,
    game.setup,
    game.steps,
    game.sayThis,
    game.easier,
    game.harder,
    game.notice,
    game.safety,
    game.inclusion,
    game.why,
    game.bonus,
    game.extras,
    game.evidenceNote,
    game.audioScript,
  ]);

describe('what parents read', () => {
  it.each(games.map((g) => [g.id, g] as const))('%s has no internal notes or codes', (_id, game) => {
    const text = parentText(game);
    expect(text).not.toMatch(/\((?:R|GH)\d+\)/);
    expect(text).not.toMatch(/\b(?:TS|TH|MV|FC|CR|DK|GH)\d+\b/);
    expect(text).not.toMatch(/process praise|inhibitory|Tools of the Mind|reviewer/i);
    expect(JSON.stringify(game.extras)).not.toMatch(/"label":"Dose/);
  });

  it.each(games.map((g) => [g.id, g] as const))('%s keeps to the claims policy', (_id, game) => {
    expect(parentText(game)).not.toMatch(/\bIQ\b|smarter|genius|gifted|guarantee/i);
  });

  it('never ranks a child as anyone’s best', () => {
    for (const game of games) expect(parentText(game)).not.toMatch(/sabse achhe|best play partner/i);
  });

  it('lessons follow the same policy', () => {
    const text = JSON.stringify(getMicroLessons());
    expect(text).not.toMatch(/\bIQ\b|smarter|genius|gifted|guarantee/i);
  });
});

describe('safety', () => {
  it.each(games.map((g) => [g.id, g] as const))('%s has a safety line and clear steps', (_id, game) => {
    expect(game.safety.trim().length).toBeGreaterThan(0);
    expect(game.steps.length).toBeGreaterThanOrEqual(4);
  });

  it('the youngest age group stays clear of known choking and injury items', () => {
    for (const game of getBand('A').games) {
      const text = JSON.stringify([game.materials, game.steps, game.easier, game.harder]);
      expect(text).not.toMatch(/\b(coins?|beads?|buttons?|marbles?|magnets?|batter(?:y|ies)|balloons?)\b/i);
      expect(text).not.toMatch(/small pieces/i);
    }
  });

  it('nothing suggests matches, chillies or wearing string', () => {
    for (const game of games) {
      const text = JSON.stringify([game.materials, game.steps, game.easier, game.harder, game.audioScript]);
      expect(text).not.toMatch(/matchbox|chilli|\bmirch\b|necklace|\bmaala\b/i);
    }
  });
});
