import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Eye,
  Heart,
  Lightbulb,
  MoonStar,
  Play as PlayIcon,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { useChildJourney, useFamily } from '../app/family';
import { useAppUi } from '../app/ui';
import { AreaArt } from '../components/AreaArt';
import { Checklist, splitItems } from '../components/Checklist';
import { shortName } from '../components/ChildSwitcher';
import { Favourites } from '../components/Favourites';
import { FeedbackForm } from '../components/Feedback';
import { LessonVoice, PhoneDown, VoiceNote } from '../components/Helpers';
import { TourCue, useQuickTour } from '../components/QuickTour';
import { AreaChip, Button, Card, cx, EvidenceStars, evidenceText, Md, Notice, Sheet } from '../components/ui';
import { getBand, getGame, getMicroLesson, personalizeGame } from '../content';
import type { BandInfo, Game } from '../content/types';
import { type Play as PlayRow, UserFacingError } from '../data';
import { isFavourite } from '../domain/favourites';
import { dayStatus, levelHint } from '../domain/journey';
import { hasOwnSafetyLine } from '../domain/messages';
import { useBackToClose } from '../lib/backToClose';
import { useDialogFocus } from '../lib/useDialogFocus';

export function Play() {
  const { childId = '', day: dayParam = '' } = useParams();
  const { children: kids, profile, store } = useFamily();
  const child = kids.find((c) => c.id === childId);
  const { state, plays } = useChildJourney(child);
  const day = Number(dayParam);
  const rawGame = child ? getGame(child.band, day) : undefined;
  const childName = child ? shortName(child.nickname) : '';
  // Swap the scripts' [Name] placeholder for the child's name (memoised so the
  // "game viewed" event below fires once per game, not on every render).
  const game = useMemo(
    () => (rawGame ? personalizeGame(rawGame, childName) : undefined),
    [rawGame, childName],
  );
  const [phoneDown, setPhoneDown] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);
  const practice = useQuickTour();
  const [tourStep, setTourStep] = useState<2 | 3 | 5>(2);

  useEffect(() => {
    if (game && !practice) store.track('game_viewed', { game: game.id });
  }, [game, practice, store]);

  if (!child || !game) return <Navigate to="/today" replace />;
  const status = dayStatus(day, state);
  if (status === 'locked' || status === 'waiting') return <Navigate to="/journey" replace />;
  const isReplay = status === 'done' && !practice;
  const band = getBand(child.band).band;
  // The only per-child logic (Doc 09 §2): suggest a level from the last rating.
  const lastRated = plays.filter((p) => p.levelFit && p.day < day).at(-1)?.levelFit;
  const hint = isReplay ? null : levelHint(lastRated);
  const hintText = hint === 'easier' ? game.easier : hint === 'harder' ? game.harder : null;

  // A game can be hearted once it has been played.
  const played = plays.find((p) => p.day === day);

  const actionProps: ActionProps = {
    isReplay,
    tourStep: practice ? tourStep : undefined,
    showCue: !phoneDown && !finishOpen,
    onSteps: () => setStepsOpen(true),
    onPhoneDown: () => setPhoneDown(true),
    onFinish: () => setFinishOpen(true),
  };

  return (
    <div className="pb-28 lg:pb-0">
      <div className="mb-4 flex items-center justify-between">
        <Link
          to={isReplay ? '/journey' : '/today'}
          className="-ml-2 inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-sm font-semibold text-ink-2 hover:bg-paper-2"
        >
          <ArrowLeft className="size-4" /> Back
        </Link>
        {played && !practice ? <FavouriteButton play={played} /> : null}
      </div>

      <Header
        game={game}
        child={shortName(child.nickname)}
        band={band}
        isReplay={isReplay}
        showChild={kids.length > 1}
      />

      <div className="mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
        {/* Right column on desktop; first on phones because safety comes before play. */}
        <aside className="space-y-4 lg:sticky lg:top-8 lg:order-2">
          <BeforeYouStart game={game} band={band} childId={child.id} />
          <VoiceNote
            game={game}
            language={profile?.language ?? 'hi'}
            practice={practice}
            onTourReady={practice && tourStep === 2 ? () => setTourStep(3) : undefined}
          />
          <div className="hidden lg:block">
            <ActionStack {...actionProps} />
          </div>
        </aside>

        <div className="mt-4 space-y-4 lg:order-1 lg:mt-0">
          {hint && hintText ? (
            <div className="rounded-3xl bg-haldi-soft p-4">
              <p className="text-xs font-semibold tracking-[0.14em] text-terra uppercase">
                {hint === 'easier' ? 'Last game felt too hard' : 'Last game felt too easy'}
              </p>
              <p className="mt-1 text-[15px] leading-relaxed">
                <span className="font-semibold">
                  Try this {hint === 'easier' ? 'easier' : 'harder'} way:{' '}
                </span>
                <Md text={hintText} />
              </p>
            </div>
          ) : null}

          {!practice && (game.day === 14 || game.day === 20) ? (
            <Favourites
              child={child}
              title="Favourites to choose from"
              hint="Show these to your child and let them pick."
            />
          ) : null}

          <Section title="How to play" icon={<Sparkles className="size-4" />}>
            <ol className="space-y-3">
              {game.steps.map((s, i) => (
                <li key={s} className="flex gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-neel text-sm font-bold text-on-neel">
                    {i + 1}
                  </span>
                  <p className="pt-0.5 text-[15px] leading-relaxed text-ink-2 md:text-base">
                    <Md text={s} />
                  </p>
                </li>
              ))}
            </ol>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-neel-soft p-3 pl-4">
              <p className="text-sm text-ink-2">Playing now? Go one step at a time, in big text.</p>
              <Button size="sm" disabled={practice} onClick={() => setStepsOpen(true)}>
                <PlayIcon className="size-4" /> Step-by-step
              </Button>
            </div>
            <p className="mt-3 text-xs text-ink-3">
              Short on time? The first two steps plus the ending count as a full play.
            </p>
          </Section>

          {game.sayThis.length ? (
            <Section title="Say this" icon={<span aria-hidden>💬</span>}>
              <ul className="space-y-2">
                {game.sayThis.map((s) => (
                  <li
                    key={s}
                    className="rounded-2xl rounded-bl-md bg-haldi-soft px-4 py-2.5 text-[15px] leading-relaxed"
                  >
                    <Md text={s} />
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          {game.easier || game.harder ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {game.easier ? <Tip label="Make it easier" text={game.easier} /> : null}
              {game.harder ? <Tip label="Make it harder" text={game.harder} /> : null}
            </div>
          ) : null}

          {game.extras.map((x) => (
            <Section key={x.label} title={x.label} icon={<Lightbulb className="size-4" />}>
              {x.text ? (
                <p className="text-[15px] leading-relaxed text-ink-2">
                  <Md text={x.text} />
                </p>
              ) : null}
              {x.items.length ? (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] text-ink-2">
                  {x.items.map((i) => (
                    <li key={i}>
                      <Md text={i} />
                    </li>
                  ))}
                </ul>
              ) : null}
            </Section>
          ))}

          {game.notice ? (
            <Section title="Notice" icon={<Eye className="size-4" />}>
              <p className="text-[15px] leading-relaxed text-ink-2">
                <Md text={game.notice} />
              </p>
              <p className="mt-2 text-xs text-ink-3">This is for noticing and enjoying, not a test.</p>
            </Section>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            {game.inclusion ? <Tip label="Every child can play" text={game.inclusion} /> : null}
            {game.bonus ? <Tip label="Bonus moment" text={game.bonus} /> : null}
          </div>
        </div>
      </div>

      {/* Sticky action bar on phones and tablets */}
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-paper/95 backdrop-blur-md md:left-24 lg:hidden">
        <div className="mx-auto max-w-3xl px-3 pt-2">
          <ActionBar {...actionProps} />
        </div>
      </div>

      {stepsOpen ? (
        <StepPlayer
          game={game}
          isReplay={isReplay}
          onClose={() => setStepsOpen(false)}
          onPhoneDown={() => {
            setStepsOpen(false);
            setPhoneDown(true);
          }}
          onFinish={() => {
            setStepsOpen(false);
            setFinishOpen(true);
          }}
        />
      ) : null}
      {phoneDown ? (
        <PhoneDown
          game={game}
          practice={practice}
          onExit={(completed) => {
            setPhoneDown(false);
            if (practice) setTourStep(5);
            else if (completed && !isReplay) setFinishOpen(true);
          }}
        />
      ) : null}
      {!isReplay ? (
        <FinishSheet
          open={finishOpen}
          onClose={() => setFinishOpen(false)}
          game={game}
          childId={child.id}
          childName={shortName(child.nickname)}
          practice={practice}
          existing={practice ? undefined : played}
        />
      ) : null}
    </div>
  );
}

type ActionProps = {
  isReplay: boolean;
  tourStep?: 2 | 3 | 5;
  showCue: boolean;
  onSteps: () => void;
  onPhoneDown: () => void;
  onFinish: () => void;
};

function TourActionCue({ step, scroll }: { step?: 2 | 3 | 5; scroll?: boolean }) {
  if (step === 3) {
    return (
      <TourCue step={3} scroll={scroll}>
        When you’re ready to play, tap <strong>Phone down</strong>.
      </TourCue>
    );
  }
  if (step === 5) {
    return (
      <TourCue step={5} scroll={scroll}>
        When the game is over, tap <strong>We played!</strong> to see how to save it.
      </TourCue>
    );
  }
  return null;
}

/** Desktop side panel: three full-width buttons, stacked. */
function ActionStack({ isReplay, tourStep, showCue, onSteps, onPhoneDown, onFinish }: ActionProps) {
  return (
    <div className="flex flex-col gap-3">
      {showCue ? <TourActionCue step={tourStep} scroll /> : null}
      {isReplay ? (
        <Link
          to="/journey"
          className="inline-flex h-12 items-center justify-center rounded-full bg-neel font-semibold text-on-neel shadow-lift"
        >
          Done
        </Link>
      ) : (
        <Button
          data-tour-target={tourStep === 5 ? 5 : undefined}
          disabled={tourStep !== undefined && tourStep !== 5}
          onClick={onFinish}
        >
          <Check className="size-4" /> We played!
        </Button>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" disabled={tourStep !== undefined} onClick={onSteps}>
          <PlayIcon className="size-4" /> Step-by-step
        </Button>
        <Button
          variant="secondary"
          data-tour-target={tourStep === 3 ? 3 : undefined}
          disabled={tourStep === 2}
          onClick={onPhoneDown}
        >
          <MoonStar className="size-4" /> Phone-Down
        </Button>
      </div>
    </div>
  );
}

/** Phone/tablet bottom bar: two compact icon actions + one primary action. */
function ActionBar({ isReplay, tourStep, showCue, onSteps, onPhoneDown, onFinish }: ActionProps) {
  return (
    <div className="space-y-2">
      {showCue ? <TourActionCue step={tourStep} /> : null}
      <div className="flex items-center gap-2">
        <CompactAction
          icon={<PlayIcon className="size-5" />}
          label="Steps"
          disabled={tourStep !== undefined}
          onClick={onSteps}
        />
        <CompactAction
          icon={<MoonStar className="size-5" />}
          label="Phone down"
          tourTarget={tourStep === 3 ? 3 : undefined}
          disabled={tourStep === 2}
          onClick={onPhoneDown}
        />
        {isReplay ? (
          <Link
            to="/journey"
            className="ml-1 inline-flex h-12 flex-1 items-center justify-center rounded-full bg-neel font-semibold text-on-neel shadow-lift"
          >
            Done
          </Link>
        ) : (
          <Button
            className="ml-1 flex-1"
            data-tour-target={tourStep === 5 ? 5 : undefined}
            disabled={tourStep !== undefined && tourStep !== 5}
            onClick={onFinish}
          >
            <Check className="size-4" /> We played!
          </Button>
        )}
      </div>
    </div>
  );
}

function CompactAction({
  icon,
  label,
  tourTarget,
  disabled,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  tourTarget?: number;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      data-tour-target={tourTarget}
      onClick={onClick}
      className="flex h-12 w-[4.75rem] shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold whitespace-nowrap text-ink-2 transition hover:bg-paper-2 active:scale-95 disabled:opacity-50"
    >
      {icon}
      {label}
    </button>
  );
}

function Header({
  game,
  child,
  band,
  isReplay,
  showChild,
}: {
  game: Game;
  child: string;
  band: BandInfo;
  isReplay: boolean;
  showChild: boolean;
}) {
  return (
    <header className="flex items-start gap-5">
      <AreaArt area={game.area} className="hidden size-28 shrink-0 rounded-[1.75rem] shadow-card md:block" />
      <div className="min-w-0 flex-1 space-y-3">
        <p className="text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase">
          {showChild ? `${child} · ` : ''}Day {game.day}
          {isReplay ? ' · Replay' : ''} · {band.name}
        </p>
        <div>
          <h1 className="text-[34px] leading-[1.05] font-semibold md:text-[44px]">{game.title}</h1>
          {game.titleLocal ? <p className="mt-1 text-lg text-ink-3 italic">{game.titleLocal}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AreaChip area={game.area} />
          {game.secondaryAreas.map((a) => (
            <AreaChip key={a} area={a} />
          ))}
          <span className="rounded-full bg-paper-2 px-2.5 py-1 text-xs font-semibold text-ink-2">
            {game.duration}
          </span>
        </div>
        <details className="group max-w-2xl rounded-2xl bg-card px-4 py-3 shadow-card">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2">
              <EvidenceStars level={game.evidence} note={game.evidenceNote} />
              <span className="font-semibold text-ink-2">Why it works</span>
            </span>
            <ChevronDown className="size-4 text-ink-3 transition group-open:rotate-180" />
          </summary>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
            <Md text={game.why} />
          </p>
          <p className="mt-2 text-xs text-ink-3">
            {evidenceText(game.evidence)}
            {game.evidenceNote ? ` Note: ${game.evidenceNote}.` : ''}
          </p>
        </details>
      </div>
    </header>
  );
}

function BeforeYouStart({ game, band, childId }: { game: Game; band: BandInfo; childId: string }) {
  return (
    <Section title="Before you start" icon={<ShieldAlert className="size-4" />} tone="terra">
      <p className="mb-1 text-sm font-semibold">You need</p>
      {/^nothing\b/i.test(game.materials.trim()) ? (
        // "Nothing. Use whatever…" is not a list to tick.
        <p className="text-[15px] leading-relaxed text-ink-2">
          <Md text={game.materials} />
        </p>
      ) : (
        <Checklist
          items={splitItems(game.materials)}
          storageKey={`mat-${childId}-${game.id}`}
          hint="tap when ready"
        />
      )}
      {game.setup ? (
        <div className="mt-4">
          <p className="text-sm font-semibold">Setup</p>
          <p className="text-[15px] leading-relaxed text-ink-2">
            <Md text={game.setup} />
          </p>
        </div>
      ) : null}
      <div className="mt-4 rounded-2xl bg-terra-soft px-4 py-3 text-[15px] leading-relaxed">
        <p className="font-semibold">⚠ Safety</p>
        {hasOwnSafetyLine(game.safety) ? (
          <p className="text-ink-2">
            <Md text={game.safety} />
          </p>
        ) : null}
        <p className="mt-1 text-ink-2">
          <Md text={band.standingSafety} />
        </p>
      </div>
    </Section>
  );
}

function Section({
  title,
  icon,
  children,
  tone = 'neel',
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
  tone?: 'neel' | 'terra';
}) {
  return (
    <Card as="section" className="p-5 md:p-6">
      <h2
        className={cx(
          'mb-3 flex items-center gap-2 text-lg font-semibold',
          tone === 'terra' ? 'text-terra' : 'text-neel',
        )}
      >
        {icon} <span className="text-ink">{title}</span>
      </h2>
      {children}
    </Card>
  );
}

function Tip({ label, text }: { label: string; text: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-line bg-paper-2/60 p-4">
      <p className="text-sm font-semibold text-ink">{label}</p>
      <p className="mt-1 text-[15px] leading-relaxed text-ink-2">
        <Md text={text} />
      </p>
    </div>
  );
}

/* ---------------------------------------------------------- Favourite */

function FavouriteButton({ play }: { play: PlayRow }) {
  const { store, refresh } = useFamily();
  const { toast } = useAppUi();
  const saved = isFavourite(play);
  // Shows the change at once; the saved value takes over once it is back.
  const [shown, setShown] = useState(saved);
  const [busy, setBusy] = useState(false);
  useEffect(() => setShown(saved), [saved]);

  async function toggle() {
    const next = !shown;
    setShown(next);
    setBusy(true);
    try {
      await store.setFavourite(play.id, next);
      await refresh();
      toast(next ? 'Added to Favourites' : 'Removed from Favourites');
    } catch (err) {
      setShown(!next);
      toast(err instanceof UserFacingError ? err.message : 'That didn’t save. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-pressed={shown}
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition active:scale-95',
        shown ? 'bg-terra-soft text-terra' : 'text-ink-2 hover:bg-paper-2',
      )}
    >
      <Heart className={cx('size-4', shown && 'fill-current')} />
      {shown ? 'Favourite' : 'Add to favourites'}
    </button>
  );
}

/* ---------------------------------------------------- Step-by-step player */

function StepPlayer({
  game,
  isReplay,
  onClose,
  onPhoneDown,
  onFinish,
}: {
  game: Game;
  isReplay: boolean;
  onClose: () => void;
  onPhoneDown: () => void;
  onFinish: () => void;
}) {
  const total = game.steps.length;
  const [i, setI] = useState(0);
  const [sayIndex, setSayIndex] = useState(0);
  const touchX = useRef<number | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  useDialogFocus(dialog);
  useBackToClose(onClose);
  const last = i === total - 1;
  const next = useCallback(() => setI((v) => Math.min(total - 1, v + 1)), [total]);
  const prev = useCallback(() => setI((v) => Math.max(0, v - 1)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Space on a focused button must press that button, not skip ahead.
      const onButton = e.key === ' ' && e.target instanceof HTMLElement && e.target.closest('button');
      if (e.key === 'ArrowRight' || (e.key === ' ' && !onButton)) {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'Escape') onClose();
    };
    // The page behind stays still through the `data-overlay` rule in styles.css.
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, onClose]);

  const say = game.sayThis[sayIndex % Math.max(1, game.sayThis.length)];

  // Portal to <body>: the animated page wrapper would otherwise trap a fixed overlay.
  return createPortal(
    <div
      ref={dialog}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex h-dvh flex-col bg-paper outline-none"
      data-overlay
      role="dialog"
      aria-modal="true"
      aria-label={`${game.title}, step by step`}
      onTouchStart={(e) => {
        touchX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const start = touchX.current;
        const end = e.changedTouches[0]?.clientX;
        if (start == null || end == null) return;
        if (end - start < -50) next();
        if (end - start > 50) prev();
      }}
    >
      <div className="mx-auto flex w-full max-w-3xl shrink-0 items-center gap-4 px-5 pt-5 [@media(max-height:600px)]:pt-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-2 text-ink-3 hover:bg-paper-2"
          aria-label="Close step-by-step"
        >
          <X className="size-5" />
        </button>
        <div className="flex flex-1 gap-1.5" aria-hidden>
          {game.steps.map((s, n) => (
            <span
              key={s}
              className={cx('h-1.5 flex-1 rounded-full transition-colors', n <= i ? 'bg-neel' : 'bg-line')}
            />
          ))}
        </div>
        <span className="text-sm font-semibold text-ink-3 tabular-nums">
          {i + 1}/{total}
        </span>
      </div>

      {/* Long steps scroll here, so the buttons below always stay on screen. */}
      <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col overflow-y-auto px-6 py-8 [@media(max-height:600px)]:py-3">
        <div className="my-auto flex flex-col">
          <p className="text-sm font-semibold tracking-[0.14em] text-ink-3 uppercase">
            {game.title} · Step {i + 1}
          </p>
          <p
            key={i}
            className="animate-slide mt-4 font-display text-[28px] leading-snug font-medium md:text-[40px] md:leading-tight [@media(max-height:600px)]:mt-2 [@media(max-height:600px)]:text-[22px]!"
            aria-live="polite"
          >
            <Md text={game.steps[i] ?? ''} />
          </p>

          {say ? (
            <button
              type="button"
              onClick={() => setSayIndex((v) => v + 1)}
              className="mt-8 max-w-xl self-start rounded-3xl rounded-bl-md bg-haldi-soft px-5 py-4 text-left transition active:scale-[0.99] [@media(max-height:600px)]:mt-3 [@media(max-height:600px)]:py-2.5"
            >
              <span className="block text-xs font-semibold tracking-[0.14em] text-terra uppercase">
                Try saying {game.sayThis.length > 1 ? '· tap for another' : ''}
              </span>
              <span className="mt-1 block text-lg leading-relaxed [@media(max-height:600px)]:text-base">
                <Md text={say} />
              </span>
            </button>
          ) : null}
        </div>
      </div>

      <div className="safe-bottom mx-auto flex w-full max-w-3xl shrink-0 items-center gap-3 px-5 pb-5 [@media(max-height:600px)]:pb-2">
        <Button variant="secondary" onClick={prev} disabled={i === 0} aria-label="Previous step">
          <ArrowLeft className="size-5" />
        </Button>
        <Button variant="ghost" onClick={onPhoneDown} aria-label="Phone-Down Mode">
          <MoonStar className="size-4" /> <span className="hidden sm:inline">Phone-Down</span>
        </Button>
        <div className="flex-1" />
        {last ? (
          isReplay ? (
            <Button onClick={onClose} className="px-8">
              Done
            </Button>
          ) : (
            <Button variant="haldi" onClick={onFinish} className="px-8">
              <Check className="size-5" /> We played!
            </Button>
          )
        ) : (
          <Button onClick={next} className="px-8">
            Next <ArrowRight className="size-5" />
          </Button>
        )}
      </div>
      <p className="hidden shrink-0 pb-3 text-center text-xs text-ink-3 md:block [@media(max-height:600px)]:hidden!">
        Use ← → arrow keys, or swipe on a phone.
      </p>
    </div>,
    document.body,
  );
}

/* ---------------------------------------------------- 3-tap feedback */

function FinishSheet({
  open,
  onClose,
  game,
  childId,
  childName,
  existing,
  practice,
}: {
  open: boolean;
  onClose: () => void;
  game: Game;
  childId: string;
  childName: string;
  existing?: PlayRow;
  practice: boolean;
}) {
  const { store, today, refresh, profile } = useFamily();
  const { celebrate, toast } = useAppUi();
  const navigate = useNavigate();
  const [play, setPlay] = useState<PlayRow | null>(existing ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const lesson = getMicroLesson(game.microLesson);

  async function log(version: 'full' | 'short') {
    if (practice) {
      navigate('/today', { replace: true });
      toast('Tour complete! Today’s game is ready whenever you are.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const p = await store.logPlay({ childId, day: game.day, gameId: game.id, playedOn: today, version });
      store.track('play_logged', { version, day: game.day });
      setPlay(p);
      celebrate();
    } catch (err) {
      setError(err instanceof UserFacingError ? err.message : 'Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const close = () => {
    onClose();
    if (play) {
      // Navigate first: refreshing turns this page into a replay and unmounts the sheet.
      navigate('/today');
      toast(`Day ${game.day} with ${childName} saved`);
      void refresh();
    }
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      title={saved ? 'Shabash! 🎉' : play ? 'How did it go?' : 'You played!'}
    >
      {saved ? (
        <div className="space-y-4">
          <p className="text-[15px] leading-relaxed text-ink-2">
            Day {game.day} with {childName} is done. Thank you for playing, and for telling us how it went.
          </p>
          {lesson ? (
            <div className="rounded-3xl bg-haldi-soft p-4">
              <p className="text-xs font-semibold tracking-[0.14em] text-terra uppercase">
                Today’s tip for you · 1 min
              </p>
              <p className="mt-1 text-lg font-semibold">{lesson.title}</p>
              <p className="mt-1 text-ink-3 italic">“{lesson.lineHi}”</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
                <Md text={lesson.body} />
              </p>
              <LessonVoice lessonId={lesson.id} language={profile?.language ?? 'hi'} />
              <p className="mt-3 text-xs text-ink-3">It stays in Moments to read again.</p>
            </div>
          ) : null}
          <Button size="lg" onClick={close}>
            See you tomorrow
          </Button>
        </div>
      ) : !play ? (
        <div className="space-y-3">
          <p className="text-[15px] text-ink-2">Which version did you play?</p>
          <Button size="lg" busy={busy} onClick={() => log('full')}>
            The full game
          </Button>
          <Button size="lg" variant="secondary" busy={busy} onClick={() => log('short')}>
            The short version
          </Button>
          <p className="text-center text-xs text-ink-3">
            {practice
              ? 'Choose either version to finish the tour. This is just practice.'
              : 'Both count. Short days are real days.'}
          </p>
          {error ? <Notice tone="warn">{error}</Notice> : null}
        </div>
      ) : (
        <div className="space-y-5">
          <p className="rounded-2xl bg-leaf-soft px-4 py-3 text-sm font-semibold text-ink">
            ✓ Day {game.day} is saved. Three quick taps help us suggest the right level next time.
          </p>
          <FeedbackForm play={play} onSaved={() => setSaved(true)} onSkip={close} />
        </div>
      )}
    </Sheet>
  );
}
