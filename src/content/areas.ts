import type { AreaId } from './types';

// The 6 Growth Areas + The Bond. Kept apart from the game content so the
// landing page can use it without loading every game.
export const AREA_INFO: Record<AreaId, { label: string; hindi: string; blurb: string }> = {
  talk: {
    label: 'Talk & Stories',
    hindi: 'Baat aur Kahani',
    blurb: 'Words, books, rhymes and back-and-forth talk.',
  },
  think: {
    label: 'Think & Solve',
    hindi: 'Socho aur Suljhao',
    blurb: 'Numbers, shapes, memory, patterns and focus.',
  },
  move: {
    label: 'Move & Play',
    hindi: 'Chalo aur Khelo',
    blurb: 'Big moves, small fingers, balance and self-control.',
  },
  feel: {
    label: 'Feel & Connect',
    hindi: 'Mehsoos aur Rishte',
    blurb: 'Naming feelings, calming down, taking turns.',
  },
  create: {
    label: 'Create & Imagine',
    hindi: 'Banao aur Socho',
    blurb: 'Clay, music, pretend play and making things.',
  },
  habits: {
    label: 'Grow Habits',
    hindi: 'Achhi Aadatein',
    blurb: 'Mealtimes, helping, routines and self-care.',
  },
  bond: { label: 'The Bond', hindi: 'Hamara Rishta', blurb: 'Every game is built around time together.' },
};
