import { describe, expect, it } from 'vitest';
import { getGame, personalizeGame } from './index';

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

  it('does not change the original content', () => {
    const game = getGame('A', 1);
    if (!game) throw new Error('missing game');
    personalizeGame(game, 'Shuvam');
    expect(JSON.stringify(game)).toContain('[Name]');
  });
});
