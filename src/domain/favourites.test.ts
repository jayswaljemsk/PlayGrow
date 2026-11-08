import { describe, expect, it } from 'vitest';
import { isFavourite } from './favourites';

describe('isFavourite', () => {
  it('follows "Loved it" until the parent chooses', () => {
    expect(isFavourite({ favourite: null, enjoyment: 'happy' })).toBe(true);
    expect(isFavourite({ favourite: undefined, enjoyment: 'neutral' })).toBe(false);
    expect(isFavourite({ favourite: null, enjoyment: null })).toBe(false);
  });

  it('lets the parent add or remove a game either way', () => {
    expect(isFavourite({ favourite: false, enjoyment: 'happy' })).toBe(false);
    expect(isFavourite({ favourite: true, enjoyment: 'sad' })).toBe(true);
  });
});
