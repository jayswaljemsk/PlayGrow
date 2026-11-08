import bandA from './generated/band-a.json';
import bandB from './generated/band-b.json';
import bandC from './generated/band-c.json';
import bandD from './generated/band-d.json';
import shared from './generated/shared.json';
import type { BandContent, BandId, Game, MicroLesson, SharedContent } from './types';

// All four bands together are about 450 KB raw and 135 KB compressed. They load
// after the landing page and the service worker saves them for offline use.
const bands: Record<BandId, BandContent> = {
  A: bandA as unknown as BandContent,
  B: bandB as unknown as BandContent,
  C: bandC as unknown as BandContent,
  D: bandD as unknown as BandContent,
};
const sharedContent = shared as unknown as SharedContent;

export const getBand = (band: BandId) => bands[band];
export const getGame = (band: BandId, day: number): Game | undefined => bands[band].games[day - 1];
export const getMicroLessons = (): MicroLesson[] => sharedContent.microLessons;
/** True once the script pack marks the parent-tip voice scripts APPROVED. */
export const lessonAudioApproved = (): boolean => sharedContent.lessonAudioApproved === true;
export const getMicroLesson = (id: string | null): MicroLesson | undefined =>
  id ? sharedContent.microLessons.find((m) => m.id === id) : undefined;
export const keepAsideFor = (day: number) =>
  day === 1 || day === 8 || day === 15 ? sharedContent.keepAside[Math.floor((day - 1) / 7)] : undefined;

export { AREA_INFO } from './areas';

export interface SosStarter {
  id: string;
  title: string;
  bands: BandId[];
  setup: string;
}

/** Busy Parent SOS starters used in the pilot (research Doc 06, scripts index §6). */
export const SOS_STARTERS: SosStarter[] = [
  {
    id: 'S1',
    title: 'Kitchen helper corner',
    bands: ['A', 'B', 'C', 'D'],
    setup:
      'Your child sits on the floor near you with steel katoris, spoons, a sieve, a bowl and a ball of chapati dough. Under 3: no small items.',
  },
  {
    id: 'S2',
    title: 'Busy basket',
    bands: ['A', 'B'],
    setup:
      'A basket of 5–6 safe “treasures” from the house to explore: a big spoon, a sock ball, a small box with a lid, a steel glass.',
  },
  {
    id: 'S5',
    title: 'Atta clay',
    bands: ['A', 'B', 'C', 'D'],
    setup: 'A ball of atta clay, a katori and a spoon. Squeeze, roll, poke, repeat.',
  },
  {
    id: 'S6',
    title: 'Sorting tray',
    bands: ['B', 'C', 'D'],
    setup: 'Mixed spoons, pegs or socks and 2–3 bowls. “Sort them any way you like!”',
  },
  {
    id: 'S7',
    title: 'Drawing on a big sheet',
    bands: ['B', 'C', 'D'],
    setup: 'An old newspaper taped to the floor and crayons. “Draw everything you saw today.”',
  },
  {
    id: 'S9',
    title: 'Book basket',
    bands: ['A', 'B', 'C', 'D'],
    setup: '5 picture books or magazines. “Find all the animals!”',
  },
];
export const SOS_SAFETY =
  'Keep your child in sight. No small items for under-3s. No water play while you’re busy.';

/**
 * Emoji for a game's artwork. Flag emojis (e.g. 🇮🇳 on Family Days) show as
 * plain letters on Windows, so they are replaced with a family emoji.
 */
export function gameEmoji(game: Pick<Game, 'emoji'>): string {
  const e = game.emoji?.trim();
  if (!e || /^[A-Za-z]/.test(e)) return '✨';
  if (/^[\u{1F1E6}-\u{1F1FF}]{2}$/u.test(e)) return '👨‍👩‍👧';
  return e;
}

/**
 * Scripts write [Name] where the parent should say the child's name.
 * Returns a copy of the game with every [Name] replaced.
 */
export function personalizeGame(game: Game, name: string): Game {
  const swap = (v: unknown): unknown => {
    if (typeof v === 'string') return v.replace(/\[name\]/gi, name);
    if (Array.isArray(v)) return v.map(swap);
    if (v && typeof v === 'object')
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swap(x)]));
    return v;
  };
  return swap(game) as Game;
}
