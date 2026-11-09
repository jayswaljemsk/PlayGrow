import { type ReactNode, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router';

export const TOUR_START = '/today?tour=1';

export function useQuickTour() {
  const [params] = useSearchParams();
  return params.get('tour') === '1';
}

type Cutout = { x: number; y: number; width: number; height: number; rx: number };

function cutout(node: HTMLElement, padding = 0): Cutout {
  const { x, y, width, height } = node.getBoundingClientRect();
  const radius = Number.parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0;
  return {
    x: Math.round(x) - padding,
    y: Math.round(y) - padding,
    width: Math.round(width) + padding * 2,
    height: Math.round(height) + padding * 2,
    rx: Math.min(radius + padding, height / 2 + padding),
  };
}

/** The spotlight sits over sticky bars and the Phone-Down overlay. Its holes
 * keep the actual control, the cue and any open script at full contrast. */
export function TourCue({
  step,
  children,
  scroll = false,
  target = step,
}: {
  step: number;
  children: ReactNode;
  scroll?: boolean;
  target?: string | number;
}) {
  const ref = useRef<HTMLElement>(null);
  const mask = useId();
  const [holes, setHoles] = useState<Cutout[]>([]);

  useLayoutEffect(() => {
    const cue = ref.current;
    if (!cue) return;
    const controls = [...document.querySelectorAll<HTMLElement>(`[data-tour-target="${target}"]`)];
    const context = document.querySelector<HTMLElement>(`[data-tour-context="${step}"]`);
    let frame = 0;
    function measure() {
      frame = 0;
      const control = controls.find((node) => node.getClientRects().length > 0);
      const next =
        cue?.getClientRects().length && control
          ? [cutout(control, 5), cutout(cue), ...(context ? [cutout(context, 2)] : [])]
          : [];
      setHoles((previous) => (JSON.stringify(previous) === JSON.stringify(next) ? previous : next));
    }
    function queue() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    const resize = new ResizeObserver(queue);
    for (const node of [document.documentElement, cue, ...controls]) resize.observe(node);
    if (context) resize.observe(context);
    window.addEventListener('resize', queue);
    window.addEventListener('scroll', queue, true);
    window.visualViewport?.addEventListener('resize', queue);
    window.visualViewport?.addEventListener('scroll', queue);
    document.addEventListener('animationend', queue);
    measure();
    // Run after the route's own scroll reset.
    const scrollFrame = requestAnimationFrame(() => {
      if (scroll) cue.scrollIntoView({ block: 'center', behavior: 'instant' });
      queue();
    });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(scrollFrame);
      resize.disconnect();
      window.removeEventListener('resize', queue);
      window.removeEventListener('scroll', queue, true);
      window.visualViewport?.removeEventListener('resize', queue);
      window.visualViewport?.removeEventListener('scroll', queue);
      document.removeEventListener('animationend', queue);
    };
  }, [scroll, step, target]);

  return (
    <>
      <aside
        ref={ref}
        aria-label="PlayGrow quick tour"
        className="w-full rounded-2xl border border-neel/50 bg-card p-3 text-left text-ink shadow-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="text-xs font-bold tracking-wide text-neel uppercase">Practice · Step {step} of 5</p>
          <Link to="/today" replace className="tap rounded px-1 text-sm font-semibold text-neel underline">
            End tour
          </Link>
        </div>
        <p className="mt-1 text-sm leading-snug" role="status">
          {children}
        </p>
      </aside>
      {holes[0] &&
        createPortal(
          <svg
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[55] h-full w-full"
            data-tour-spotlight
          >
            <defs>
              <mask id={mask}>
                <rect width="100%" height="100%" fill="white" />
                <rect {...holes[0]} fill="black" />
                <rect {...holes[1]} fill="black" />
                {holes[2] && <rect {...holes[2]} fill="black" />}
              </mask>
            </defs>
            <rect width="100%" height="100%" fill="#080916" fillOpacity=".72" mask={`url(#${mask})`} />
            <rect {...holes[0]} fill="none" stroke="#ffcf70" strokeWidth="3" />
          </svg>,
          document.body,
        )}
    </>
  );
}
