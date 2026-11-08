import { RefreshCw } from 'lucide-react';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { cx } from '../components/ui';
import { neighbourTab, PULL_LIMIT, PULL_TRIGGER, resist, swipeStep, touchIntent } from '../domain/gestures';

export { ADMIN_TAB_PATHS, TAB_PATHS } from '../domain/gestures';

// Touch gestures for the parent app and founder portal: swipe between tabs, pull to refresh.
// Both are the app's own, so the browser's pull-to-refresh is switched off in CSS.

const IGNORE = '[contenteditable="true"], [data-no-swipe], input[type="range"], audio, video';

/** Somewhere a touch must be left to the browser or to an open overlay. */
function leaveAlone(target: EventTarget | null): boolean {
  if (document.querySelector('dialog[open], [data-overlay]')) return true;
  if (!(target instanceof Element)) return true;
  if (target.closest(IGNORE)) return true;
  // Fields and dropdowns can be swiped across, but not the one you're typing in.
  const field = target.closest('input, textarea, select');
  if (field && field === document.activeElement) return true;
  // Anything that scrolls sideways keeps its own swipes.
  for (let el: Element | null = target; el && el !== document.body; el = el.parentElement) {
    const { overflowX } = getComputedStyle(el);
    if ((overflowX === 'auto' || overflowX === 'scroll') && el.scrollWidth > el.clientWidth) return true;
  }
  return false;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Pressing the tab you're already on takes you gently back to its top, like most
 * phone apps. Returns true when it did, so the press doesn't also navigate.
 */
export function scrollTopIfCurrent(pathname: string, to: string): boolean {
  if (pathname !== to) return false;
  window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
  return true;
}

let clearSlide = 0;
/**
 * Gets the next page ready to slide in beside the current one, continuing from where
 * the finger let go. Returns false where the browser can't animate two pages at once,
 * and the page then uses its simpler slide-in instead.
 */
export function prepareTabSlide(direction: 'left' | 'right', dragX = 0): boolean {
  if (!('startViewTransition' in document) || reducedMotion()) return false;
  const root = document.documentElement;
  root.dataset.slide = direction;
  root.style.setProperty('--drag-x', `${dragX}px`);
  window.clearTimeout(clearSlide);
  clearSlide = window.setTimeout(() => {
    delete root.dataset.slide;
    root.style.removeProperty('--drag-x');
  }, 700);
  return true;
}

/**
 * The class a newly shown page enters with, worked out once per page and then kept.
 * Keeping it matters: a class that changes later (a re-render, or a paired slide
 * finishing) would start the animation again and the page would arrive twice.
 * When the paired slide is already moving the page, the page adds no motion of its own.
 */
export function usePageEntrance(
  pathname: string,
  slideFor: (from: string | null, to: string) => 'left' | 'right' | null,
): string {
  const shown = useRef<{ pathname: string; className: string } | null>(null);
  if (shown.current?.pathname !== pathname) {
    const slide = slideFor(shown.current?.pathname ?? null, pathname);
    const paired = Boolean(document.documentElement.dataset.slide);
    const className = paired
      ? ''
      : slide === 'left'
        ? 'animate-tab-left'
        : slide === 'right'
          ? 'animate-tab-right'
          : 'animate-fade';
    shown.current = { pathname, className };
  }
  return shown.current.className;
}

export function useShellGestures(
  area: RefObject<HTMLElement | null>,
  onRefresh: () => Promise<unknown>,
  tabs: readonly string[],
) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const pulled = useRef(0);
  const latest = useRef({ pathname, onRefresh, refreshing, tabs });
  latest.current = { pathname, onRefresh, refreshing, tabs };

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    let start: { x: number; y: number; t: number } | null = null;
    let intent: ReturnType<typeof touchIntent> = 'wait';
    let dx = 0;
    let shownX = 0;
    let page: HTMLElement | null = null;

    const reset = () => {
      start = null;
      intent = 'wait';
      dx = 0;
      shownX = 0;
    };

    const springBack = (node: HTMLElement) => {
      node.style.transition = 'transform 0.22s cubic-bezier(0.2, 0.7, 0.2, 1)';
      node.style.transform = '';
      const clear = () => {
        node.style.transition = '';
        node.style.willChange = '';
      };
      node.addEventListener('transitionend', clear, { once: true });
      window.setTimeout(clear, 300);
    };

    const onStart = (e: TouchEvent) => {
      reset();
      const touch = e.touches[0];
      if (e.touches.length !== 1 || !touch || latest.current.refreshing) return;
      // The screen edges belong to the phone's own back gesture.
      if (touch.clientX < 24 || touch.clientX > window.innerWidth - 24) return;
      // While a slide is still finishing, touches land on the page as a whole;
      // they count as long as they are over the content area.
      const sliding = e.target === document.documentElement && document.documentElement.dataset.slide;
      if (!sliding && !(e.target instanceof Node && el.contains(e.target))) return;
      if (!sliding && leaveAlone(e.target)) return;
      start = { x: touch.clientX, y: touch.clientY, t: e.timeStamp };
      page = el.firstElementChild instanceof HTMLElement ? el.firstElementChild : null;
    };

    const onMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!start || !touch) return;
      const mx = touch.clientX - start.x;
      const my = touch.clientY - start.y;
      if (intent === 'wait') {
        intent = touchIntent(mx, my);
        // A pull only counts from the very top of the page.
        if (intent === 'down' && window.scrollY > 0) intent = 'other';
        if (
          intent === 'sideways' &&
          !neighbourTab(latest.current.pathname, 1, latest.current.tabs) &&
          !neighbourTab(latest.current.pathname, -1, latest.current.tabs)
        ) {
          intent = 'other';
        }
      }
      if (intent === 'sideways' && page) {
        dx = mx;
        const step = mx < 0 ? 1 : -1;
        // Past the first or last tab, the page only gives a little.
        const shown = neighbourTab(latest.current.pathname, step, latest.current.tabs)
          ? mx
          : Math.sign(mx) * resist(Math.abs(mx), 60);
        shownX = shown;
        page.style.transition = '';
        page.style.willChange = 'transform';
        page.style.transform = `translate3d(${shown}px, 0, 0)`;
      } else if (intent === 'down') {
        pulled.current = resist(Math.max(0, my), PULL_LIMIT);
        setPull(pulled.current);
      }
    };

    const onEnd = (e: TouchEvent) => {
      if (!start) return;
      if (intent === 'sideways' && page) {
        const node = page;
        const step = swipeStep(dx, window.innerWidth, dx / Math.max(1, e.timeStamp - start.t));
        const next = step ? neighbourTab(latest.current.pathname, step, latest.current.tabs) : null;
        if (next && prepareTabSlide(step === 1 ? 'left' : 'right', shownX)) {
          // Both pages move together, carrying on from where the finger let go.
          navigate(next, { viewTransition: true });
        } else if (next) {
          // Simpler fallback: finish the slide out, then the new tab slides in.
          node.style.transition = reducedMotion() ? '' : 'transform 0.14s ease-in, opacity 0.14s ease-in';
          node.style.transform = `translate3d(${-step * window.innerWidth * 0.35}px, 0, 0)`;
          node.style.opacity = '0';
          window.setTimeout(() => navigate(next), reducedMotion() ? 0 : 130);
        } else {
          springBack(node);
        }
      } else if (intent === 'down') {
        if (pulled.current >= PULL_TRIGGER) {
          setPull(PULL_TRIGGER);
          setRefreshing(true);
          // Long enough to see that something happened, even when the answer is instant.
          const minimum = new Promise((done) => setTimeout(done, 650));
          void Promise.allSettled([latest.current.onRefresh(), minimum]).then(() => {
            setRefreshing(false);
            setPull(0);
          });
        } else {
          setPull(0);
        }
        pulled.current = 0;
      }
      reset();
    };

    const onCancel = () => {
      if (intent === 'sideways' && page) springBack(page);
      if (intent === 'down') {
        pulled.current = 0;
        setPull(0);
      }
      reset();
    };

    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onEnd, { passive: true });
    window.addEventListener('touchcancel', onCancel, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onCancel);
    };
  }, [area, navigate]);

  return { pull, refreshing };
}

/** The round marker that comes down with the finger and spins while refreshing. */
export function PullIndicator({ pull, refreshing }: { pull: number; refreshing: boolean }) {
  const ready = pull >= PULL_TRIGGER;
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 z-30 flex justify-center"
        style={{
          transform: `translate3d(0, ${pull - 44}px, 0)`,
          opacity: pull > 4 || refreshing ? 1 : 0,
          transition: pull === 0 || refreshing ? 'transform 0.2s ease-out, opacity 0.2s' : undefined,
        }}
      >
        <span
          className={cx(
            'mt-16 grid size-10 place-items-center rounded-full bg-card shadow-lift',
            ready || refreshing ? 'text-neel' : 'text-ink-3',
          )}
        >
          <RefreshCw
            className={cx('size-5', refreshing && 'animate-spin')}
            style={refreshing ? undefined : { transform: `rotate(${(pull / PULL_TRIGGER) * 270}deg)` }}
          />
        </span>
      </div>
      <p role="status" className="sr-only">
        {refreshing ? 'Refreshing' : ''}
      </p>
    </>
  );
}
