import {
  ArrowRight,
  CalendarCheck2,
  Clock,
  Heart,
  LifeBuoy,
  PackageOpen,
  PartyPopper,
  Wind,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { useChildJourney, useFamily } from '../app/family';
import { ChildAvatar } from '../components/ChildSwitcher';
import { CalmSheet, SosSheet } from '../components/Helpers';
import { AreaChip, Button, Card, cx, EvidenceStars, LinkButton, Md, Notice, Sheet } from '../components/ui';
import { getBand, getGame, getMicroLesson, keepAsideFor } from '../content';
import type { BandId, KeepAsideWeek, MicroLesson } from '../content/types';
import { type Child, type SkipReason, UserFacingError } from '../data';
import { CALM_FROM_DAY, journeyState, PILOT_DAYS, SOS_FROM_DAY } from '../domain/journey';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function Today() {
  const { profile, children: kids, plays, today, store, activeChildId, setActiveChildId } = useFamily();
  const active = kids.find((k) => k.id === activeChildId) ?? kids[0];
  const siblings = kids.filter((k) => k.id !== active?.id);
  const [sos, setSos] = useState(false);
  const [calm, setCalm] = useState(false);
  const bands = [...new Set(kids.map((k) => k.band))];
  // Features unlock by journey progress (Doc 08): SOS from Day 3, Calm Corner from Day 11.
  const reached = Math.max(
    0,
    ...kids.map((k) => {
      const p = plays.filter((x) => x.childId === k.id);
      return p.length + (p.some((x) => x.playedOn === today) ? 0 : 1);
    }),
  );

  return (
    <div className="space-y-5">
      <header className="animate-rise">
        <p className="text-sm font-semibold text-ink-3">
          {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
        <h1 className="mt-1 text-[34px] leading-tight font-semibold">
          {greeting()}, {profile?.displayName}
        </h1>
      </header>

      {active ? <TodayCard key={active.id} child={active} /> : null}

      {siblings.length ? (
        <section aria-label="Also today" className="space-y-2">
          <h2 className="text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase">Also today</h2>
          {siblings.map((k) => (
            <SiblingRow key={k.id} child={k} onSwitch={() => setActiveChildId(k.id)} />
          ))}
        </section>
      ) : null}

      {active ? <FamilyCards child={active} /> : null}

      {reached >= SOS_FROM_DAY || reached >= CALM_FROM_DAY ? (
        <div className="grid grid-cols-2 gap-3">
          {reached >= SOS_FROM_DAY ? (
            <QuickAction
              icon={<LifeBuoy className="size-5" />}
              title="Busy Parent SOS"
              sub="15 minutes, no phone"
              tone="terra"
              onClick={() => {
                setSos(true);
                store.track('busy_sos_opened');
              }}
            />
          ) : null}
          {reached >= CALM_FROM_DAY ? (
            <QuickAction
              icon={<Wind className="size-5" />}
              title="Calm Corner"
              sub="For big feelings"
              tone="neel"
              onClick={() => {
                setCalm(true);
                store.track('calm_corner_opened');
              }}
            />
          ) : null}
        </div>
      ) : null}

      <SosSheet open={sos} bands={bands} onClose={() => setSos(false)} />
      <CalmSheet open={calm} bands={bands} onClose={() => setCalm(false)} />
    </div>
  );
}

function SiblingRow({ child, onSwitch }: { child: Child; onSwitch: () => void }) {
  const { state } = useChildJourney(child);
  const label = state.complete
    ? '20 days complete 🎉'
    : state.playedToday
      ? `Played today ✓`
      : `Day ${state.nextDay}: ${getGame(child.band, state.nextDay ?? 1)?.title ?? ''}`;
  return (
    <button
      type="button"
      onClick={onSwitch}
      className="flex w-full items-center gap-3 rounded-3xl border border-line/60 bg-card p-3 text-left shadow-card transition hover:border-neel/50"
    >
      <ChildAvatar child={child} />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{child.nickname}</span>
        <span className="block truncate text-sm text-ink-3">{label}</span>
      </span>
      <span className="text-sm font-semibold text-neel">Switch</span>
    </button>
  );
}

/** Today's tip and the week's keep-aside list for the selected child. */
function FamilyCards({ child: selected }: { child: Child }) {
  const { plays, today } = useFamily();
  const kids = [selected];
  const lessons = new Map<string, MicroLesson>();
  const weeks = new Map<number, { week: KeepAsideWeek; bands: Set<BandId> }>();
  for (const child of kids) {
    const state = journeyState(
      plays.filter((p) => p.childId === child.id),
      today,
    );
    if (state.complete) continue;
    const day = state.nextDay ?? PILOT_DAYS;
    if (state.playedToday) {
      const lesson = getMicroLesson(getGame(child.band, state.done)?.microLesson ?? null);
      if (lesson) lessons.set(lesson.id, lesson);
    }
    // Keep the week's list visible on the day it was shown, even after playing.
    const ka = keepAsideFor(state.playedToday ? state.done : day);
    if (ka) {
      const entry = weeks.get(ka.week) ?? { week: ka, bands: new Set<BandId>() };
      entry.bands.add(child.band);
      weeks.set(ka.week, entry);
    }
  }
  return (
    <>
      {[...lessons.values()].map((lesson) => (
        <Card key={lesson.id} className="p-5">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-terra uppercase">
            <Heart className="size-3.5" /> Today’s tip for you
          </p>
          <h3 className="mt-2 text-xl font-semibold">{lesson.title}</h3>
          <p className="mt-1 text-ink-3 italic">“{lesson.lineHi}”</p>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
            <Md text={lesson.body} />
          </p>
        </Card>
      ))}
      {[...weeks.values()].map(({ week, bands }) => (
        <Card key={week.week} className="p-5">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase">
            <PackageOpen className="size-3.5" /> Keep aside for week {week.week}
          </p>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{week.allBands}</p>
          {[...bands].sort().map((b) => (
            <p key={b} className="mt-2 text-[15px] leading-relaxed text-ink-2">
              <span className="font-semibold text-ink">For {getBand(b).band.name}: </span>
              {week.byBand[b]}
            </p>
          ))}
          {bands.has('A') ? (
            <p className="mt-2 text-xs text-terra">
              ⚠ Under 3: nothing small enough to fit through a toilet-paper roll.
            </p>
          ) : null}
        </Card>
      ))}
    </>
  );
}

function QuickAction({
  icon,
  title,
  sub,
  tone,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  sub: string;
  tone: 'terra' | 'neel';
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-start gap-3 rounded-3xl border border-line/60 bg-card p-4 text-left shadow-card transition hover:-translate-y-0.5"
    >
      <span
        className={cx(
          'grid size-10 place-items-center rounded-2xl',
          tone === 'terra' ? 'bg-terra-soft text-terra' : 'bg-neel-soft text-neel',
        )}
      >
        {icon}
      </span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-ink-3">{sub}</span>
      </span>
    </button>
  );
}

function DayDots({ done, current }: { done: number; current: number | null }) {
  return (
    <div className="flex gap-1" role="img" aria-label={`${done} of ${PILOT_DAYS} days played`}>
      {Array.from({ length: PILOT_DAYS }, (_, n) => n + 1).map((d) => (
        <span
          key={d}
          className={cx(
            'h-1.5 flex-1 rounded-full',
            d <= done ? 'bg-leaf' : d === current ? 'bg-haldi' : 'bg-line',
          )}
        />
      ))}
    </div>
  );
}

function TodayCard({ child }: { child: Child }) {
  const { state, plays } = useChildJourney(child);
  const [skipOpen, setSkipOpen] = useState(false);

  if (state.complete) {
    return (
      <Card className="overflow-hidden">
        <div className="bg-haldi-soft p-6">
          <PartyPopper className="size-8 text-terra" />
          <h2 className="mt-3 text-3xl font-semibold">20 days of play with {child.nickname}!</h2>
          <p className="mt-2 text-ink-2">You did it, together. Your card and Moment Notes are waiting.</p>
          <LinkButton to="/moments" className="mt-5">
            See your 20 days <ArrowRight className="size-4" />
          </LinkButton>
        </div>
      </Card>
    );
  }

  const day = state.nextDay ?? PILOT_DAYS;
  const doneToday = state.playedToday;
  const shownDay = doneToday ? state.done : day;
  const game = getGame(child.band, shownDay);
  if (!game) return null;
  const nextGame = doneToday ? getGame(child.band, day) : undefined;

  return (
    <div className="space-y-3">
      <Card as="article" className="animate-rise overflow-hidden">
        <div className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase">
              {child.nickname} · Day {shownDay} of {PILOT_DAYS}
              {game.dayKind ? ` · ${game.dayKind}` : ''}
            </p>
            <EvidenceStars level={game.evidence} note={game.evidenceNote} />
          </div>
          <DayDots done={state.done} current={doneToday ? null : day} />

          {doneToday ? (
            <div className="flex items-start gap-3 rounded-2xl bg-leaf-soft p-4">
              <CalendarCheck2 className="mt-0.5 size-5 shrink-0 text-leaf" />
              <div>
                <p className="font-semibold">Played today: {game.title}</p>
                <p className="text-sm text-ink-2">
                  Day {day} opens tomorrow{nextGame ? `: ${nextGame.title}` : ''}. You can replay any past
                  game.
                </p>
              </div>
            </div>
          ) : null}

          <div>
            <h2 className="text-[30px] leading-tight font-semibold">
              {game.emoji && !/^[A-Za-z]/.test(game.emoji) ? (
                <span className="mr-2" aria-hidden>
                  {game.emoji}
                </span>
              ) : null}
              {game.title}
            </h2>
            {game.titleLocal ? <p className="text-ink-3 italic">{game.titleLocal}</p> : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <AreaChip area={game.area} />
            {game.secondaryAreas.map((a) => (
              <AreaChip key={a} area={a} />
            ))}
            <span className="inline-flex items-center gap-1 rounded-full bg-paper-2 px-2.5 py-1 text-xs font-semibold text-ink-2">
              <Clock className="size-3.5" /> {game.duration}
            </span>
          </div>
          <p className="text-[15px] leading-relaxed text-ink-2">
            <Md text={game.why} />
          </p>
          <p className="text-sm text-ink-3">
            <span className="font-semibold text-ink-2">You need: </span>
            <Md text={game.materials} />
          </p>
        </div>
        <div className="flex items-center gap-3 border-t border-line/70 bg-paper-2/60 px-5 py-4">
          {doneToday ? (
            <LinkButton to={`/play/${child.id}/${shownDay}`} variant="secondary" className="flex-1">
              Replay today’s game
            </LinkButton>
          ) : (
            <>
              <LinkButton to={`/play/${child.id}/${day}`} className="flex-1">
                Let’s play <ArrowRight className="size-4" />
              </LinkButton>
              <Button variant="ghost" size="sm" onClick={() => setSkipOpen(true)}>
                Not today
              </Button>
            </>
          )}
        </div>
      </Card>

      <SkipSheet
        open={skipOpen}
        onClose={() => setSkipOpen(false)}
        child={child}
        day={day}
        hasPlays={plays.length > 0}
      />
    </div>
  );
}

const REASONS: [SkipReason, string][] = [
  ['no_time', 'No time today'],
  ['not_interested', 'Child wasn’t interested'],
  ['missing_items', 'Missing items'],
  ['forgot', 'Forgot'],
  ['other', 'Something else'],
];

function SkipSheet({
  open,
  onClose,
  child,
  day,
}: {
  open: boolean;
  onClose: () => void;
  child: Child;
  day: number;
  hasPlays: boolean;
}) {
  const { store, today } = useFamily();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Sheet
      open={open}
      onClose={() => {
        onClose();
        setDone(false);
      }}
      title={done ? 'That’s completely fine' : 'Not today?'}
    >
      {done ? (
        <div className="space-y-4">
          <p className="text-[15px] leading-relaxed text-ink-2">
            Day {day} will be right here tomorrow. Nothing is lost. A hug and a little chat count too!
          </p>
          <Button size="lg" onClick={onClose}>
            Okay
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="mb-3 text-[15px] text-ink-2">
            Day {day} will wait for you. If you like, tell us why. It helps us make PlayGrow fit real days.
          </p>
          {REASONS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="flex h-12 w-full items-center rounded-2xl border border-line bg-card px-4 text-left font-semibold hover:border-neel"
              onClick={async () => {
                try {
                  await store.logSkip({ childId: child.id, skippedOn: today, reason: value });
                  setDone(true);
                } catch (err) {
                  setError(
                    err instanceof UserFacingError ? err.message : 'Could not save. Please try again.',
                  );
                }
              }}
            >
              {label}
            </button>
          ))}
          {error ? <Notice tone="warn">{error}</Notice> : null}
          <p className="pt-2 text-center text-xs text-ink-3">
            Or just close this.{' '}
            <Link to="/journey" className="underline">
              Replay an old favourite
            </Link>{' '}
            instead.
          </p>
        </div>
      )}
    </Sheet>
  );
}
