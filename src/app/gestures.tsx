import { RefreshCw } from 'lucide-react';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { cx } from '../components/ui';
import { neighbourTab, PULL_LIMIT, PULL_TRIGGER, resist, swipeStep, touchIntent } from '../domain/gestures';

// Touch gestures for the parent app: swipe between tabs, and pull down to refresh.
// Both are the app's own, so the browser's pull-to-refresh is switched off in CSS.

const IGNORE = 'input, textarea, select, [contenteditable="true"], [data-no-swipe], audio, video';

/** Somewhere a touch must be left to the browser or to an open overlay. */
function leaveAlone(target: EventTarget | null): boolean {
  if (document.querySelector('dialog[open], [data-overlay]')) return true;
  if (!(target instanceof Element)) return true;
  if (target.closest(IGNORE)) return true;
  // Anything that scrolls sideways keeps its own swipes.
  for (let el: Element | null = target; el && el !== document.body; el = el.parentElement) {
    const { overflowX } = getComputedStyle(el);
    if ((overflowX === 'auto' || overflowX === 'scroll') && el.scrollWidth > el.clientWidth) return true;
  }
  return false;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useShellGestures(area: RefObject<HTMLElement | null>, onRefresh: () => Promise<unknown>) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const pulled = useRef(0);
  const latest = useRef({ pathname, onRefresh, refreshing });
  latest.current = { pathname, onRefresh, refreshing };

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    let start: { x: number; y: number; t: number } | null = null;
    let intent: ReturnType<typeof touchIntent> = 'wait';
    let dx = 0;
    let page: HTMLElement | null = null;

    const reset = () => {
      start = null;
      intent = 'wait';
      dx = 0;
    };

    const springBack = (node: HTMLElement) => {
      node.style.transition = 'transform 0.22s cubic-bezier(0.2, 0.7, 0.2, 1)';
      node.style.transform = '';
      const clear = () => {
        node.style.transition = '';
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
      if (leaveAlone(e.target)) return;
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
          !neighbourTab(latest.current.pathname, 1) &&
          !neighbourTab(latest.current.pathname, -1)
        ) {
          intent = 'other';
        }
      }
      if (intent === 'sideways' && page) {
        dx = mx;
        const step = mx < 0 ? 1 : -1;
        // Past the first or last tab, the page only gives a little.
        const shown = neighbourTab(latest.current.pathname, step)
          ? mx
          : Math.sign(mx) * resist(Math.abs(mx), 60);
        page.style.transition = '';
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
        const next = step ? neighbourTab(latest.current.pathname, step) : null;
        if (next) {
          // Finish the slide out, then the new tab slides in from the other side.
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

    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: true });
    el.addEventListener('touchend', onEnd, { passive: true });
    el.addEventListener('touchcancel', onCancel, { passive: true });
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onCancel);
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
