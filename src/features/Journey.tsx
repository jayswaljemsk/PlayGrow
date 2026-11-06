import { ArrowRight, Check, Clock, Lock, Sun } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useChildJourney, useFamily } from '../app/family';
import { AreaArt } from '../components/AreaArt';
import { shortName } from '../components/ChildSwitcher';
import { FeedbackForm, hasFeedback } from '../components/Feedback';
import { AreaChip, cx, EvidenceStars, LinkButton, Md, PageHeader, Sheet } from '../components/ui';
import { AREA_INFO, getBand } from '../content';
import { AREAS, type Game } from '../content/types';
import type { Child, Play } from '../data';
import { type DayStatus, dayStatus } from '../domain/journey';

export function Journey() {
  const { children: kids, activeChildId } = useFamily();
  const child = kids.find((c) => c.id === activeChildId) ?? kids[0];
  const { state, plays } = useChildJourney(child);
  const [preview, setPreview] = useState<Game | null>(null);
  if (!child) return null;
  const { games, band } = getBand(child.band);
  const weeks = [1, 2, 3].map((w) => games.filter((g) => Math.ceil(g.day / 7) === w));

  return (
    <div>
      <PageHeader
        eyebrow={`${band.name} · ${band.months[0]}–${band.months[1]} months`}
        title={`${shortName(child.nickname)}’s 20 days`}
      >
        {state.done} of 20 played. One new game opens each day, and missed days never skip a game.
      </PageHeader>

      <AreasExplored games={games} done={state.done} />

      {/* Tablet and desktop: tile map grouped by week */}
      <div className="hidden space-y-8 md:block">
        {weeks.map((list, w) => (
          <section key={list[0]?.id ?? w} aria-label={`Week ${w + 1}`}>
            <h2 className="mb-3 text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase">
              Week {w + 1}
            </h2>
            <ol className="grid grid-cols-4 gap-3 lg:grid-cols-7">
              {list.map((g) => (
                <li key={g.id}>
                  <DayTile game={g} status={dayStatus(g.day, state)} onOpen={() => setPreview(g)} />
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>

      {/* Phone: vertical path */}
      <ol className="relative space-y-2 md:hidden before:absolute before:top-4 before:bottom-4 before:left-[23px] before:w-0.5 before:bg-line">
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

      <DayPreview
        game={preview}
        child={child}
        status={preview ? dayStatus(preview.day, state) : null}
        play={preview ? plays.find((p) => p.day === preview.day) : undefined}
        onClose={() => setPreview(null)}
      />
    </div>
  );
}

function DayNode({ status, day }: { status: DayStatus; day: number }) {
  return (
    <span
      className={cx(
        'relative z-10 grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold ring-4 ring-paper',
        status === 'done' && 'bg-leaf text-on-leaf',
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

function AreasExplored({ games, done }: { games: Game[]; done: number }) {
  const played = games.slice(0, done);
  return (
    <section className="mb-6 flex flex-wrap gap-2" aria-label="Growth areas explored so far">
      {AREAS.map((a) => {
        const n = played.filter((g) => g.area === a || g.secondaryAreas.includes(a)).length;
        return (
          <span
            key={a}
            title={AREA_INFO[a].blurb}
            className={cx(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold',
              n ? 'border-transparent' : 'border-line text-ink-3',
            )}
            style={
              n
                ? {
                    color: `color-mix(in srgb, var(--color-area-${a}) 60%, var(--pg-ink))`,
                    background: `color-mix(in srgb, var(--color-area-${a}) 13%, transparent)`,
                  }
                : undefined
            }
          >
            {AREA_INFO[a].label}
            <span className="tabular-nums opacity-80">{n}</span>
          </span>
        );
      })}
    </section>
  );
}

function DayTile({ game, status, onOpen }: { game: Game; status: DayStatus; onOpen: () => void }) {
  const open = status === 'done' || status === 'today';
  return (
    <button
      type="button"
      onClick={open ? onOpen : undefined}
      disabled={!open}
      aria-label={`Day ${game.day}${status === 'locked' ? ', opens soon' : `: ${game.title}`}`}
      className={cx(
        'group flex h-full w-full flex-col overflow-hidden rounded-3xl border text-left transition',
        open
          ? 'border-line/60 bg-card shadow-card hover:-translate-y-1 hover:shadow-lift'
          : 'border-dashed border-line bg-paper-2/50',
        status === 'today' && 'ring-2 ring-haldi',
      )}
    >
      <span className="relative grid h-20 place-items-center" aria-hidden>
        {status === 'locked' ? (
          <Lock className="size-5 text-ink-3" />
        ) : (
          <AreaArt area={game.area} className="absolute inset-0" />
        )}
        <span
          className={cx(
            'absolute top-2 left-2 grid size-7 place-items-center rounded-full text-[11px] font-bold',
            status === 'done' && 'bg-leaf text-on-leaf',
            status === 'today' && 'bg-haldi text-[#2a1d02]',
            status === 'waiting' && 'bg-haldi-soft text-ink-2',
            status === 'locked' && 'bg-card text-ink-3',
          )}
        >
          {status === 'done' ? <Check className="size-3.5" strokeWidth={3} /> : game.day}
        </span>
      </span>
      <span className="flex flex-1 flex-col gap-1 p-3">
        <span className="text-[11px] font-semibold text-ink-3">
          Day {game.day}
          {status === 'today'
            ? ' · Today'
            : status === 'waiting'
              ? ' · Tomorrow'
              : game.dayKind
                ? ` · ${game.dayKind}`
                : ''}
        </span>
        <span
          className={cx(
            'line-clamp-2 text-sm leading-snug font-semibold',
            status === 'locked' && 'text-ink-3',
          )}
        >
          {status === 'locked' ? AREA_INFO[game.area].label : game.title}
        </span>
      </span>
    </button>
  );
}

function DayPreview({
  game,
  child,
  status,
  play,
  onClose,
}: {
  game: Game | null;
  child: Child;
  status: DayStatus | null;
  play?: Play;
  onClose: () => void;
}) {
  return (
    <Sheet open={Boolean(game)} onClose={onClose} title={game ? `Day ${game.day} · ${game.title}` : ''}>
      {game ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <AreaChip area={game.area} />
            <span className="inline-flex items-center gap-1 rounded-full bg-paper-2 px-2.5 py-1 text-xs font-semibold text-ink-2">
              <Clock className="size-3.5" /> {game.duration}
            </span>
            <EvidenceStars level={game.evidence} note={game.evidenceNote} />
          </div>
          <p className="text-[15px] leading-relaxed text-ink-2">
            <Md text={game.why} />
          </p>
          <p className="text-sm text-ink-3">
            <span className="font-semibold text-ink-2">You need: </span>
            <Md text={game.materials} />
          </p>
          {play?.note ? (
            <div className="rounded-2xl bg-haldi-soft p-4">
              <p className="text-xs font-semibold tracking-[0.14em] text-terra uppercase">Your Moment Note</p>
              <p className="mt-1 font-display text-lg">“{play.note}”</p>
            </div>
          ) : null}
          {play ? <PlayFeedback play={play} /> : null}
          <LinkButton to={`/play/${child.id}/${game.day}`} size="lg">
            {status === 'done' ? 'Replay this game' : 'Play today’s game'} <ArrowRight className="size-4" />
          </LinkButton>
        </div>
      ) : null}
    </Sheet>
  );
}

/** Add or change feedback for a day that's already played. */
function PlayFeedback({ play }: { play: Play }) {
  const { refresh } = useFamily();
  const [open, setOpen] = useState(false);
  if (open) {
    return (
      <div className="rounded-3xl border border-line bg-card p-4">
        <FeedbackForm
          play={play}
          onSaved={() => {
            setOpen(false);
            void refresh();
          }}
          onSkip={() => setOpen(false)}
          skipLabel="Cancel"
        />
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="text-sm font-semibold text-neel hover:underline"
    >
      {hasFeedback(play) ? 'Change how it went' : 'Tell us how it went'}
    </button>
  );
}
