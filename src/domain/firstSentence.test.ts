import { describe, expect, it } from 'vitest';
import { getGame } from '../content';
import { firstSentence } from './firstSentence';

describe('firstSentence', () => {
  it('stops at the end of the first sentence', () => {
    expect(firstSentence('One thing. Another thing.')).toBe('One thing.');
    expect(firstSentence('Is it *fun*? Yes.')).toBe('Is it *fun*?');
  });

  it('is not fooled by e.g.', () => {
    expect(firstSentence('Use a toy (e.g. a Ball) to start. Then stop.')).toBe(
      'Use a toy (e.g. a Ball) to start.',
    );
  });

  it('returns the whole text when there is no full stop', () => {
    expect(firstSentence('No stop here')).toBe('No stop here');
  });

  it('gives every game a short whole sentence for the phone home screen', () => {
    for (const band of ['A', 'B', 'C', 'D'] as const) {
      for (let day = 1; day <= 20; day += 1) {
        const why = getGame(band, day)?.why ?? '';
        const opening = firstSentence(why);
        expect(opening, `${band} day ${day}`).toMatch(/[.!?]["”’*)]*$/);
        expect(opening.length, `${band} day ${day}: ${opening}`).toBeLessThanOrEqual(190);
      }
    }
  });
});
