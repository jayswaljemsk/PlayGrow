// Back on phones works like an Android app, not like browser history:
//   - a page inside a section goes up to that section (Family › Details → Family),
//   - a game, survey or another tab goes to Today,
//   - on Today (or the founder portal's front page) the first press says
//     "Press back again to close PlayGrow" and only a second press within 2 seconds leaves.
// Full-screen views (step-by-step, Phone-Down) still close first: see backToClose.ts.
//
// How: every managed page keeps one spare history entry on top (a "trap"). Back removes
// the trap, which this module notices, and it then shows the right page in place
// instead of whatever page was visited before. History never grows with old pages, so
// leaving from Today really leaves. Desktop browsers keep their usual Back.
import { overlayHandlesBack } from './backToClose';

type State = { pgTrap?: true; pgDepth?: number; [k: string]: unknown } | null;
type Navigate = (to: string, opts: { replace: true }) => unknown;

/** Where Back goes from a page, or null on a home page. Undefined: not ours, normal browser Back. */
export function parentOf(path: string): string | null | undefined {
  if (path === '/today' || path === '/admin') return null;
  if (path === '/journey' || path === '/moments' || path === '/family') return '/today';
  if (path.startsWith('/family/')) return '/family';
  if (path.startsWith('/play/') || path.startsWith('/survey/')) return '/today';
  if (path.startsWith('/admin/')) return '/admin';
  return undefined;
}

const EXIT_WINDOW_MS = 2000;

const state = () => window.history.state as State;

let enabled = false;
let navigate: Navigate | null = null;
let page = '';
/** Between a Back press and the parent page replacing it: no new trap until then. */
let goingUp = false;
/** How many browser entries this app has above its first one, counting traps. */
let depth = 0;
let lastHomeBack = 0;
let hint: HTMLElement | null = null;

function showHint() {
  hint?.remove();
  const box = document.createElement('div');
  box.setAttribute('aria-live', 'polite');
  box.className = 'pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex justify-center px-4 md:bottom-8';
  const text = document.createElement('p');
  text.className =
    'animate-rise rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-paper shadow-lift';
  text.textContent = 'Press back again to close PlayGrow';
  box.append(text);
  document.body.append(box);
  hint = box;
  window.setTimeout(() => {
    if (hint === box) {
      box.remove();
      hint = null;
    }
  }, EXIT_WINDOW_MS);
}

function pushTrap() {
  depth += 1;
  window.history.pushState({ ...state(), pgTrap: true, pgDepth: depth }, '');
}

/** Called after every page change: records this entry's depth and makes sure a trap sits on top. */
function settle(path: string, action: 'PUSH' | 'REPLACE' | 'POP') {
  const s = state();
  if (action === 'PUSH') depth += 1;
  else if (action === 'POP' && typeof s?.pgDepth === 'number') depth = s.pgDepth;
  if (s?.pgDepth !== depth) window.history.replaceState({ ...s, pgDepth: depth }, '');
  // The router's own view of a Back press this module is already handling.
  if (goingUp && action === 'POP') return;
  goingUp = false;
  page = path;
  if (parentOf(path) !== undefined && !state()?.pgTrap) pushTrap();
}

function onPopState() {
  if (overlayHandlesBack()) return;
  const s = state();
  if (typeof s?.pgDepth === 'number') depth = s.pgDepth;
  // Landing on a trap means a deeper page was left the usual way: nothing to change.
  if (s?.pgTrap) return;
  const parent = parentOf(page);
  if (parent === undefined) return;
  if (parent) {
    // Back from a page: once the router has seen the Back press, show the parent in this
    // entry instead, and settle() adds a fresh trap.
    goingUp = true;
    window.setTimeout(() => navigate?.(parent, { replace: true }), 0);
    return;
  }
  // Back on a home page: the first press only warns, the second within 2 seconds leaves.
  const now = Date.now();
  if (now - lastHomeBack < EXIT_WINDOW_MS) {
    lastHomeBack = 0;
    hint?.remove();
    hint = null;
    // Past this app's first entry: the installed app closes, a browser tab goes to the previous site.
    window.history.go(-(depth + 1));
    return;
  }
  lastHomeBack = now;
  showHint();
  pushTrap();
}

const isTouchDevice = () =>
  navigator.maxTouchPoints > 0 || window.matchMedia?.('(display-mode: standalone)').matches;

interface RouterLike {
  state: {
    location: { pathname: string };
    historyAction: 'PUSH' | 'REPLACE' | 'POP';
    navigation: { state: string };
  };
  subscribe(fn: (s: RouterLike['state']) => void): unknown;
  navigate(to: string, opts: { replace: true }): unknown;
}

/**
 * Step 1, before the router is created: listen for Back first, so the page being left
 * is still known when the router hears about it.
 */
export function listenForBack() {
  if (enabled || !isTouchDevice()) return;
  enabled = true;
  window.addEventListener('popstate', onPopState);
}

/** Step 2, right after the router is created: follow its page changes. */
export function installAndroidBack(router: RouterLike) {
  if (!enabled) return;
  navigate = (to, opts) => router.navigate(to, opts);
  // A reload keeps this entry's depth; a fresh start is depth 0.
  const s = state();
  depth = typeof s?.pgDepth === 'number' ? s.pgDepth : 0;
  settle(router.state.location.pathname, 'REPLACE');
  let last = router.state.location;
  router.subscribe((rs) => {
    if (rs.navigation.state !== 'idle' || rs.location === last) return;
    last = rs.location;
    settle(rs.location.pathname, rs.historyAction);
  });
}
