import type { Play } from '../data';

/** A parent's own heart wins; until they choose, "Loved it" makes a game a favourite. */
export const isFavourite = (play: Pick<Play, 'favourite' | 'enjoyment'>): boolean =>
  play.favourite ?? play.enjoyment === 'happy';
