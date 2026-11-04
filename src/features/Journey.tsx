import { Check, Lock, Sun } from 'lucide-react';
import { Link } from 'react-router';
import { useChildJourney, useFamily } from '../app/family';
import { AreaChip, cx, PageHeader } from '../components/ui';
import { getBand } from '../content';
import { type DayStatus, dayStatus } from '../domain/journey';

export function ChildTabs() {
  const { children: kids, activeChildId, setActiveChildId } = useFamily();
  if (kids.length < 2) return null;
  return (
    <div className="mb-5 flex gap-2 overflow-x-auto" role="tablist" aria-label="Child">
      {kids.map((c) => (
        <button
          key={c.id}
          type="button"
          role="tab"
          aria-selected={c.id === activeChildId}
          onClick={() => setActiveChildId(c.id)}
          className={cx(
            'h-10 shrink-0 rounded-full border px-4 text-sm font-semibold transition',
            c.id === activeChildId ? 'border-neel bg-neel text-on-neel' : 'border-line bg-card text-ink-2',
          )}
        >
          {c.nickname}
        </button>
      ))}
    </div>
  );
}

export function Journey() {
  const { children: kids, activeChildId } = useFamily();
  const child = kids.find((c) => c.id === activeChildId) ?? kids[0];
  const { state } = useChildJourney(child);
  if (!child) return null;
  const { games, band } = getBand(child.band);

  return (
    <div>
      <PageHeader
        eyebrow={`${band.name} · ${band.months[0]}–${band.months[1]} months`}
        title={`${child.nickname}’s 20 days`}
      >
        {state.done} of 20 played. One new game opens each day, and missed days never skip a game.
      </PageHeader>
      <ChildTabs />
      <ol className="relative space-y-2 before:absolute before:top-4 before:bottom-4 before:left-[23px] before:w-0.5 before:bg-line">
        {games.map((g) => {
          const status = dayStatus(g.day, state);
          const weekStart = g.day === 1 || g.day === 8 || g.day === 15;
          const node = <DayNode status={status} day={g.day} />;
          const body = (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-ink-3">
                Day {g.day}
                {g.dayKind ? ` · ${g.dayKind}` : ''}
                {status === 'today' ? ' · Today' : status === 'waiting' ? ' · Tomorrow' : ''}
              </p>
              <p className={cx('truncate font-semibold', status === 'locked' ? 'text-ink-3' : 'text-ink')}>
                {status === 'locked' ? 'Opens soon' : g.title}
              </p>
              <div className="mt-1">
                <AreaChip area={g.area} />
              </div>
            </div>
          );
          return (
            <li key={g.id}>
              {weekStart ? (
                <p className="relative z-10 mt-4 mb-2 ml-14 text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase">
                  Week {Math.ceil(g.day / 7)}
                </p>
              ) : null}
              {status === 'done' || status === 'today' ? (
                <Link
                  to={`/play/${child.id}/${g.day}`}
                  className={cx(
                    'relative flex items-center gap-4 rounded-3xl p-2 pr-4 transition hover:bg-card',
                    status === 'today' && 'bg-card shadow-card ring-2 ring-haldi',
                  )}
                >
                  {node}
                  {body}
                  <span className="text-sm font-semibold text-neel">
                    {status === 'done' ? 'Replay' : 'Play'}
                  </span>
                </Link>
              ) : (
                <div className="relative flex items-center gap-4 p-2 pr-4" aria-disabled>
                  {node}
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function DayNode({ status, day }: { status: DayStatus; day: number }) {
  return (
    <span
      className={cx(
        'relative z-10 grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold ring-4 ring-paper',
        status === 'done' && 'bg-leaf text-white',
        status === 'today' && 'bg-haldi text-[#2a1d02]',
        status === 'waiting' && 'bg-haldi-soft text-ink-2',
        status === 'locked' && 'bg-paper-2 text-ink-3',
      )}
      style={{ marginLeft: 8 }}
    >
      {status === 'done' ? (
        <Check className="size-4" strokeWidth={3} />
      ) : status === 'today' ? (
        <Sun className="size-4" />
      ) : status === 'locked' ? (
        <Lock className="size-3.5" />
      ) : (
        day
      )}
    </span>
  );
}
