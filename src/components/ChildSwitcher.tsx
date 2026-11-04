import { Check, ChevronDown, Settings2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useFamily } from '../app/family';
import { getBand } from '../content';
import type { Child } from '../data';
import { journeyState } from '../domain/journey';
import { cx, Sheet } from './ui';

const TONES = [
  'bg-haldi-soft text-terra',
  'bg-neel-soft text-neel',
  'bg-leaf-soft text-leaf',
  'bg-terra-soft text-terra',
];

/** Stable colour per child, by the order they were added. */
export function useChildTone() {
  const { children: kids } = useFamily();
  return (id: string) =>
    TONES[
      Math.max(
        0,
        kids.findIndex((k) => k.id === id),
      ) % TONES.length
    ];
}

export function ChildAvatar({ child, size = 'md' }: { child: Child; size?: 'sm' | 'md' }) {
  const tone = useChildTone();
  return (
    <span
      aria-hidden
      className={cx(
        'grid shrink-0 place-items-center rounded-full font-display font-semibold',
        size === 'sm' ? 'size-8 text-sm' : 'size-11 text-lg',
        tone(child.id),
      )}
    >
      {child.nickname.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Profile switcher in the app header. The selected child drives Today, Journey and Moments. */
export function ChildSwitcher() {
  const { children: kids, activeChildId, setActiveChildId, plays, today } = useFamily();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const active = kids.find((k) => k.id === activeChildId) ?? kids[0];
  if (!active) return null;

  const status = (child: Child) => {
    const s = journeyState(
      plays.filter((p) => p.childId === child.id),
      today,
    );
    if (s.complete) return '20 days complete 🎉';
    if (s.playedToday) return `Played today ✓ · Day ${s.done} of 20`;
    return `Day ${s.nextDay} is ready`;
  };

  const choose = (id: string) => {
    setActiveChildId(id);
    setOpen(false);
    // A game page belongs to one child; switching takes you to the new child's day.
    if (pathname.startsWith('/play/')) navigate('/today');
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-full border border-line bg-card py-1 pr-3 pl-1 shadow-card transition hover:bg-paper-2"
        aria-label={`Playing with ${active.nickname}. Switch child`}
      >
        <ChildAvatar child={active} size="sm" />
        <span className="max-w-28 truncate text-sm font-semibold">{active.nickname}</span>
        {kids.length > 1 ? (
          <span className="flex -space-x-2" aria-hidden>
            {kids
              .filter((k) => k.id !== active.id)
              .slice(0, 2)
              .map((k) => (
                <span key={k.id} className="ring-2 ring-card rounded-full scale-75">
                  <ChildAvatar child={k} size="sm" />
                </span>
              ))}
          </span>
        ) : null}
        <ChevronDown className="size-4 text-ink-3" />
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Who are you playing with?">
        <ul className="space-y-2">
          {kids.map((k) => {
            const selected = k.id === active.id;
            return (
              <li key={k.id}>
                <button
                  type="button"
                  onClick={() => choose(k.id)}
                  aria-pressed={selected}
                  className={cx(
                    'flex w-full items-center gap-3 rounded-3xl border p-3 text-left transition',
                    selected ? 'border-neel bg-neel-soft' : 'border-line bg-card hover:border-neel/50',
                  )}
                >
                  <ChildAvatar child={k} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{k.nickname}</span>
                    <span className="block text-sm text-ink-3">
                      {getBand(k.band).band.name} · {status(k)}
                    </span>
                  </span>
                  {selected ? (
                    <span className="grid size-7 place-items-center rounded-full bg-neel text-on-neel">
                      <Check className="size-4" strokeWidth={3} />
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
        <Link
          to="/family"
          onClick={() => setOpen(false)}
          className="mt-4 flex items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-neel hover:bg-neel-soft"
        >
          <Settings2 className="size-4" /> Add or manage children
        </Link>
      </Sheet>
    </>
  );
}
