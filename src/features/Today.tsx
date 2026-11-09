import {
  ArrowRight,
  CalendarCheck2,
  Check,
  ClipboardList,
  Clock,
  Heart,
  LifeBuoy,
  Lock,
  PackageOpen,
  PartyPopper,
  Sun,
  Wind,
} from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useChildJourney, useFamily } from '../app/family';
import { useAppUi } from '../app/ui';
import { AreaArt } from '../components/AreaArt';
import { Checklist, splitItems } from '../components/Checklist';
import { ChildAvatar, shortName } from '../components/ChildSwitcher';
import { FeedbackForm, hasFeedback } from '../components/Feedback';
import { LessonVoice } from '../components/Helpers';
import { TourCue, useQuickTour } from '../components/QuickTour';
import { HowItWorksCard, InstallCard } from '../components/TodayExtras';
import { AreaChip, Button, Card, cx, EvidenceStars, LinkButton, Md, Notice, Sheet } from '../components/ui';
import { getBand, getGame, getMicroLesson, keepAsideFor, personalizeGame } from '../content';
import { SURVEYS } from '../content/surveys';
import { type Child, type SkipReason, UserFacingError } from '../data';
import { firstSentence } from '../domain/firstSentence';
import { dayStatus, type JourneyState, levelHint, PILOT_DAYS, surveyDue } from '../domain/journey';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

/** A tap on the daily reminder opens /today?from=reminder: count it once, then tidy the address. */
function useReminderOpened() {
  const { store } = useFamily();
  const [params, setParams] = useSearchParams();
  const fromReminder = params.get('from') === 'reminder';
  useEffect(() => {
    if (!fromReminder) return;
    store.track('reminder_opened', { source: 'push' });
    setParams({}, { replace: true });
  }, [fromReminder, store, setParams]);
}

export function Today() {
  const { profile, children: kids, activeChildId, setActiveChildId } = useFamily();
  useReminderOpened();
  const active = kids.find((k) => k.id === activeChildId) ?? kids[0];
  const siblings = kids.filter((k) => k.id !== active?.id);
  if (!active) return null;

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-8">
      <div className="space-y-6">
        <header>
          <p className="text-sm font-semibold text-ink-3">
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <h1 className="mt-1 text-[32px] leading-tight font-semibold md:text-[40px]">
            {greeting()}, {profile?.displayName}
          </h1>
        </header>

        {/* The baseline only counts before the first game, so it comes first. */}
        <SurveyCard placement="above" />

        <TodayHero key={active.id} child={active} />

        <FeedbackPrompt child={active} />

        <SurveyCard placement="below" />

        <FirstDayGuide child={active} />

        {siblings.length ? (
          <section aria-label="Also today">
            <h2 className="mb-2 text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase">Also today</h2>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {siblings.map((k) => (
                <SiblingRow key={k.id} child={k} onSwitch={() => setActiveChildId(k.id)} />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      {/* Stacks under the game on phone/tablet; becomes the right column on desktop. */}
      <aside className="mt-6 space-y-4 lg:sticky lg:top-8 lg:mt-0">
        <SidePanel child={active} />
      </aside>
    </div>
  );
}

function SidePanel({ child }: { child: Child }) {
  const { sosUnlocked, calmUnlocked, openSos, openCalm } = useAppUi();
  return (
    <>
      <WeekCard child={child} />
      <InstallCard />
      {sosUnlocked || calmUnlocked ? (
        // On tablet and desktop these also live in the sidebar.
        <div className="grid grid-cols-2 gap-3 md:hidden">
          {sosUnlocked ? (
            <QuickAction
              icon={<LifeBuoy className="size-5" />}
              title="Busy Parent SOS"
              sub="15 min, no phone"
              tone="terra"
              onClick={openSos}
            />
          ) : null}
          {calmUnlocked ? (
            <QuickAction
              icon={<Wind className="size-5" />}
              title="Calm Corner"
              sub="For big feelings"
              tone="neel"
              onClick={openCalm}
            />
          ) : null}
        </div>
      ) : null}
      <TipAndKeepAside child={child} />
    </>
  );
}

/* ------------------------------------------------------------ Hero card */

function TodayHero({ child }: { child: Child }) {
  const { state, plays } = useChildJourney(child);
  const [skipOpen, setSkipOpen] = useState(false);
  const tour = useQuickTour();

  if (state.complete && !tour) {
    return (
      <Card className="overflow-hidden">
        <div className="bg-print bg-haldi-soft p-8">
          <PartyPopper className="size-10 text-terra" />
          <h2 className="mt-4 text-3xl font-semibold md:text-4xl">
            20 days of play with {shortName(child.nickname)}!
          </h2>
          <p className="mt-2 max-w-md text-ink-2">
            You did it, together. Your card and Moment Notes are waiting.
          </p>
          <LinkButton to="/moments" className="mt-6">
            See your 20 days <ArrowRight className="size-4" />
          </LinkButton>
        </div>
      </Card>
    );
  }

  const day = state.nextDay ?? PILOT_DAYS;
  const doneToday = state.playedToday || state.complete;
  const shownDay = doneToday ? state.done : day;
  const rawGame = getGame(child.band, shownDay);
  const game = rawGame ? personalizeGame(rawGame, shortName(child.nickname)) : undefined;
  if (!game) return null;
  const nextGame = doneToday ? getGame(child.band, day) : undefined;

  return (
    <>
      <Card
        as="article"
        className="overflow-hidden md:grid md:grid-cols-[220px_minmax(0,1fr)] lg:grid-cols-[260px_minmax(0,1fr)]"
      >
        <AreaArt area={game.area} className="h-28 md:h-auto md:min-h-64" />
        <div className="flex min-w-0 flex-col">
          <div className="space-y-3.5 p-5 md:space-y-4 md:p-7">
            <div className="flex items-center justify-between gap-3">
              <p className="min-w-0 text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase">
                {shortName(child.nickname)} · Day {shownDay} of {PILOT_DAYS}
                {game.dayKind ? ` · ${game.dayKind}` : ''}
              </p>
              <EvidenceStars level={game.evidence} note={game.evidenceNote} />
            </div>

            {doneToday && !state.complete ? (
              <div className="flex items-start gap-3 rounded-2xl bg-leaf-soft p-4">
                <CalendarCheck2 className="mt-0.5 size-5 shrink-0 text-leaf" />
                <div>
                  <p className="font-semibold">Played today. Shabash!</p>
                  <p className="text-sm text-ink-2">
                    Day {day} opens tomorrow{nextGame ? `: ${nextGame.title}` : ''}.
                  </p>
                </div>
              </div>
            ) : null}

            <div>
              <h2 className="text-[30px] leading-[1.1] font-semibold md:text-[36px]">{game.title}</h2>
              {game.titleLocal ? <p className="mt-1 text-ink-3 italic">{game.titleLocal}</p> : null}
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
            {!doneToday && levelHint(plays.at(-1)?.levelFit) ? (
              <p className="rounded-2xl bg-haldi-soft px-3 py-2 text-sm font-medium text-ink">
                Last game felt too {plays.at(-1)?.levelFit === 'hard' ? 'hard' : 'easy'}. We’ll suggest{' '}
                {plays.at(-1)?.levelFit === 'hard' ? 'an easier' : 'a harder'} way inside.
              </p>
            ) : null}
            {/* One whole sentence on phones keeps "Let's play" above the fold; full text on larger screens. */}
            <p className="text-[15px] leading-relaxed text-ink-2 md:text-base">
              <span className="md:hidden">
                <Md text={firstSentence(game.why)} />
              </span>
              <span className="hidden md:inline">
                <Md text={game.why} />
              </span>
            </p>
            <p className="text-sm text-ink-3">
              <span className="font-semibold text-ink-2">You need: </span>
              <Md text={game.materials} />
            </p>
          </div>
          <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-line/70 bg-paper-2/60 px-5 py-4 md:px-7">
            {tour ? (
              <>
                <TourCue step={1} scroll>
                  This is Today, where you find your game. Tap <strong>Let’s play</strong> to try it.
                </TourCue>
                <LinkButton
                  to={`/play/${child.id}/${shownDay}?tour=1`}
                  replace
                  data-tour-target={1}
                  className="flex-1 whitespace-nowrap md:flex-none md:px-8"
                >
                  Let’s play <ArrowRight className="size-4" />
                </LinkButton>
              </>
            ) : doneToday ? (
              <LinkButton
                to={`/play/${child.id}/${shownDay}`}
                variant="secondary"
                className="flex-1 md:flex-none"
              >
                Replay today’s game
              </LinkButton>
            ) : (
              <>
                <LinkButton
                  to={`/play/${child.id}/${day}`}
                  className="flex-1 whitespace-nowrap md:flex-none md:px-8"
                >
                  Let’s play <ArrowRight className="size-4" />
                </LinkButton>
                <Button variant="ghost" size="sm" onClick={() => setSkipOpen(true)}>
                  Not today
                </Button>
              </>
            )}
          </div>
        </div>
      </Card>
      <SkipSheet
        open={skipOpen}
        onClose={() => setSkipOpen(false)}
        child={child}
        day={day}
        hasPlays={plays.length > 0}
      />
    </>
  );
}

/* ------------------------------------------------------------ Week card */

function ProgressRing({ done }: { done: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <svg
      viewBox="0 0 84 84"
      className="size-24 shrink-0 -rotate-90"
      role="img"
      aria-label={`${done} of ${PILOT_DAYS} days played`}
    >
      <circle cx="42" cy="42" r={r} fill="none" stroke="var(--pg-line)" strokeWidth="9" />
      <circle
        cx="42"
        cy="42"
        r={r}
        fill="none"
        stroke="var(--pg-leaf)"
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - done / PILOT_DAYS)}
        className="ring-track"
      />
      <text
        x="42"
        y="42"
        textAnchor="middle"
        dominantBaseline="central"
        className="fill-ink font-display text-[20px] font-semibold"
        transform="rotate(90 42 42)"
      >
        {done}
      </text>
    </svg>
  );
}

function WeekCard({ child }: { child: Child }) {
  const { state } = useChildJourney(child);
  const focusDay = state.complete ? PILOT_DAYS : state.playedToday ? state.done : (state.nextDay ?? 1);
  const week = Math.ceil(focusDay / 7);
  const first = (week - 1) * 7 + 1;
  const days = Array.from({ length: Math.min(7, PILOT_DAYS - first + 1) }, (_, i) => first + i);
  return (
    <Card className="p-5">
      <div className="flex items-center gap-4">
        <ProgressRing done={state.done} />
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase">
            Week {week} of {Math.ceil(PILOT_DAYS / 7)}
          </p>
          <p className="mt-1 font-display text-xl leading-snug font-semibold">
            {state.done === 0 ? 'Your journey starts today' : `${state.done} of ${PILOT_DAYS} days together`}
          </p>
          <p className="mt-0.5 text-sm text-ink-3">Missed days never skip a game.</p>
        </div>
      </div>
      <ol className="mt-5 grid grid-cols-7 gap-1.5">
        {days.map((d) => (
          <WeekDay key={d} day={d} child={child} state={state} />
        ))}
      </ol>
      <Link
        to="/journey"
        className="tap mt-4 inline-flex items-center gap-1 text-sm font-semibold text-neel hover:underline"
      >
        See all 20 days <ArrowRight className="size-3.5" />
      </Link>
    </Card>
  );
}

function WeekDay({ day, child, state }: { day: number; child: Child; state: JourneyState }) {
  const status = dayStatus(day, state);
  const game = getGame(child.band, day);
  const label = `Day ${day}${game && status !== 'locked' ? `: ${game.title}` : ''} (${status === 'done' ? 'played' : status === 'today' ? 'today' : status === 'waiting' ? 'tomorrow' : 'locked'})`;
  const body = (
    <span
      className={cx(
        'flex aspect-square flex-col items-center justify-center rounded-2xl text-xs font-bold transition md:aspect-auto md:h-14 lg:aspect-square lg:h-auto',
        status === 'done' && 'bg-leaf text-on-leaf',
        status === 'today' && 'bg-haldi text-[#2a1d02] ring-4 ring-haldi/30',
        status === 'waiting' && 'bg-haldi-soft text-ink-2',
        status === 'locked' && 'bg-paper-2 text-ink-3',
      )}
    >
      {status === 'done' ? (
        <Check className="size-4" strokeWidth={3} />
      ) : status === 'today' ? (
        <Sun className="size-4" />
      ) : status === 'locked' ? (
        <Lock className="size-3" />
      ) : (
        <Clock className="size-3.5" />
      )}
      <span className="mt-0.5 text-[10px] font-semibold opacity-80">{day}</span>
    </span>
  );
  return (
    <li>
      {status === 'done' || status === 'today' ? (
        <Link
          to={`/play/${child.id}/${day}`}
          title={label}
          aria-label={label}
          className="block hover:scale-105 active:scale-95"
        >
          {body}
        </Link>
      ) : (
        <span title={label} className="block">
          <span className="sr-only">{label}</span>
          {body}
        </span>
      )}
    </li>
  );
}

/* ------------------------------------------------- Tip + keep-aside */

function TipAndKeepAside({ child }: { child: Child }) {
  const { state } = useChildJourney(child);
  const { profile } = useFamily();
  if (state.complete) return null;
  const day = state.nextDay ?? PILOT_DAYS;
  const lesson = state.playedToday
    ? getMicroLesson(getGame(child.band, state.done)?.microLesson ?? null)
    : undefined;
  // Keep the week's list visible on the day it was shown, even after playing.
  const ka = keepAsideFor(state.playedToday ? state.done : day);
  return (
    <>
      {lesson ? (
        <Card className="p-5">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-terra uppercase">
            <Heart className="size-3.5" /> Today’s tip for you
          </p>
          <h3 className="mt-2 text-xl font-semibold">{lesson.title}</h3>
          <p className="mt-1 text-ink-3 italic">“{lesson.lineHi}”</p>
          <details className="group mt-2">
            <summary className="tap cursor-pointer list-none text-sm font-semibold text-neel">
              <span className="group-open:hidden">Read the 1-minute tip</span>
              <span className="hidden group-open:inline">Hide</span>
            </summary>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
              <Md text={lesson.body} />
            </p>
          </details>
          <LessonVoice lessonId={lesson.id} language={profile?.language ?? 'hi'} />
          <Link to="/moments" className="tap mt-3 block text-sm font-semibold text-neel hover:underline">
            All your tips
          </Link>
        </Card>
      ) : null}
      {ka ? (
        <Card className="p-5">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase">
            <PackageOpen className="size-3.5" /> Keep aside for week {ka.week}
          </p>
          <div className="mt-2">
            <Checklist
              items={splitItems(`${ka.allBands} · ${ka.byBand[child.band]}`)}
              storageKey={`ka-${child.id}-${ka.week}`}
            />
          </div>
          {child.band === 'A' ? (
            <p className="mt-3 text-xs text-terra">
              ⚠ Under 3: nothing small enough to fit through a toilet-paper roll.
            </p>
          ) : null}
        </Card>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------ bits */

function SiblingRow({ child, onSwitch }: { child: Child; onSwitch: () => void }) {
  const { state } = useChildJourney(child);
  const label = state.complete
    ? '20 days complete 🎉'
    : state.playedToday
      ? 'Played today ✓'
      : `Day ${state.nextDay}: ${getGame(child.band, state.nextDay ?? 1)?.title ?? ''}`;
  return (
    <button
      type="button"
      onClick={onSwitch}
      className="flex w-full items-center gap-3 rounded-3xl border border-line/60 bg-card p-3 text-left shadow-card transition hover:-translate-y-0.5 hover:border-neel/50"
    >
      <ChildAvatar child={child} />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{child.nickname}</span>
        <span className="block text-sm text-ink-3">
          {getBand(child.band).band.name} · {label}
        </span>
      </span>
      <span className="shrink-0 text-sm font-semibold text-neel">Switch</span>
    </button>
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
      className="flex flex-col items-start gap-3 rounded-3xl border border-line/60 bg-card p-4 text-left shadow-card transition hover:-translate-y-0.5 active:scale-[0.98]"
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
            <Link to="/journey" className="tap underline">
              Replay an old favourite
            </Link>{' '}
            instead.
          </p>
        </div>
      )}
    </Sheet>
  );
}

/** Shown until the first game is played (and hidden once dismissed). */
function FirstDayGuide({ child }: { child: Child }) {
  const { state } = useChildJourney(child);
  if (state.done > 0 || state.playedToday) return null;
  return <HowItWorksCard />;
}

/** Offers feedback for the latest game if it was skipped earlier. Easy to wave away. */
function FeedbackPrompt({ child }: { child: Child }) {
  const { plays } = useChildJourney(child);
  const { refresh } = useFamily();
  const { toast } = useAppUi();
  const [open, setOpen] = useState(false);
  const latest = plays.at(-1);
  const key = latest ? `playgrow-feedback-later-${latest.id}` : '';
  const [hidden, setHidden] = useState(() => {
    try {
      return key ? localStorage.getItem(key) === '1' : false;
    } catch {
      return false;
    }
  });
  if (!latest || hasFeedback(latest) || hidden) return null;
  const hide = () => {
    setHidden(true);
    try {
      localStorage.setItem(key, '1');
    } catch {
      /* ignore */
    }
  };
  return (
    <Card className="flex flex-wrap items-center gap-3 p-4">
      {/* The minimum width sends the buttons to their own line on a narrow phone. */}
      <span className="min-w-[14rem] flex-1">
        <span className="block font-semibold">How did Day {latest.day} go?</span>
        <span className="block text-sm text-ink-3">
          Three quick taps. It helps us suggest the right level.
        </span>
      </span>
      <div className="flex items-center gap-1">
        <Button size="sm" onClick={() => setOpen(true)}>
          Tell us
        </Button>
        <Button size="sm" variant="ghost" onClick={hide}>
          Not now
        </Button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={`How did Day ${latest.day} go?`}>
        <FeedbackForm
          play={latest}
          onSaved={() => {
            setOpen(false);
            toast('Thanks for telling us');
            void refresh();
          }}
        />
      </Sheet>
    </Card>
  );
}

/** Offers the survey that's due now (Doc 08 §6). Only for parents who opted in to research. */
function SurveyCard({ placement }: { placement: 'above' | 'below' }) {
  const { researchOptIn, surveysAnswered, plays, children: kids, today } = useFamily();
  const maxDone = Math.max(0, ...kids.map((k) => plays.filter((p) => p.childId === k.id).length));
  const firstPlayedOn = plays.map((p) => p.playedOn).sort()[0] ?? null;
  const due = surveyDue({ researchOptIn, answered: surveysAnswered, maxDone, firstPlayedOn, today });
  if (!due || (due === 'baseline') !== (placement === 'above')) return null;
  const survey = SURVEYS[due];
  return (
    <Card className="flex flex-wrap items-center gap-3 border-neel/30 bg-neel-soft p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-card text-neel">
        <ClipboardList className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{survey.title}</span>
        <span className="block text-sm text-ink-2">
          About {survey.minutes} min. It helps decide what PlayGrow becomes.
        </span>
      </span>
      <LinkButton to={`/survey/${due}`} size="sm">
        Answer
      </LinkButton>
    </Card>
  );
}
