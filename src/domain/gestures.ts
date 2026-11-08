// The maths behind the app's own touch gestures, kept apart so it can be tested.

/** The tabs a sideways swipe moves between, in the order of the tab bar. */
export const TAB_PATHS = ['/today', '/journey', '/moments', '/family'] as const;

/** The tab next to this one: +1 is the tab to the right, -1 the tab to the left. */
export function neighbourTab(pathname: string, step: 1 | -1): string | null {
  const at = TAB_PATHS.indexOf(pathname as (typeof TAB_PATHS)[number]);
  if (at < 0) return null;
  return TAB_PATHS[at + step] ?? null;
}

/** Which way a page slides in when moving between two tabs, or null for any other move. */
export function tabSlide(from: string | null, to: string): 'left' | 'right' | null {
  const a = TAB_PATHS.indexOf(from as (typeof TAB_PATHS)[number]);
  const b = TAB_PATHS.indexOf(to as (typeof TAB_PATHS)[number]);
  if (a < 0 || b < 0 || a === b) return null;
  return b > a ? 'left' : 'right';
}

/** Decides what a finger is doing once it has moved far enough to tell. */
export function touchIntent(dx: number, dy: number): 'wait' | 'sideways' | 'down' | 'other' {
  if (Math.hypot(dx, dy) < 10) return 'wait';
  if (Math.abs(dx) > Math.abs(dy) * 1.3) return 'sideways';
  if (dy > 0 && dy > Math.abs(dx)) return 'down';
  return 'other';
}

/**
 * Whether a finished sideways swipe should change tab: far enough, or a quick flick.
 * Returns +1 for the next tab (finger moved left), -1 for the previous one, 0 to stay.
 */
export function swipeStep(dx: number, width: number, pxPerMs: number): 1 | -1 | 0 {
  const far = Math.abs(dx) > Math.min(width * 0.28, 120);
  const flick = Math.abs(dx) > 40 && Math.abs(pxPerMs) > 0.45;
  if (!far && !flick) return 0;
  return dx < 0 ? 1 : -1;
}

/** Stretchy resistance: follows the finger at first, then slows towards a limit. */
export function resist(distance: number, limit: number): number {
  if (distance <= 0) return 0;
  return limit * (1 - 1 / (distance / limit + 1));
}

/** How far the pull has to travel, after resistance, before letting go refreshes. */
export const PULL_TRIGGER = 64;
export const PULL_LIMIT = 120;
