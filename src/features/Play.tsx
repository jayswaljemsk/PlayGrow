import {
  ArrowLeft,
  Check,
  ChevronDown,
  Eye,
  Lightbulb,
  MoonStar,
  Share2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { useChildJourney, useFamily } from '../app/family';
import { PhoneDown, VoiceNote } from '../components/Helpers';
import { AreaChip, Button, Card, cx, EvidenceStars, evidenceText, Md, Notice, Sheet } from '../components/ui';
import { getBand, getGame, getMicroLesson } from '../content';
import type { Game } from '../content/types';
import { type Enjoyment, type LevelFit, type Play as PlayRow, UserFacingError, type Who } from '../data';
import { dayStatus } from '../domain/journey';

const plain = (s: string) => s.replace(/\*\*?(.+?)\*\*?/g, '$1');

export function Play() {
  const { childId = '', day: dayParam = '' } = useParams();
  const { children: kids, profile, store } = useFamily();
  const child = kids.find((c) => c.id === childId);
  const { state, plays } = useChildJourney(child);
  const day = Number(dayParam);
  const game = child ? getGame(child.band, day) : undefined;
  const [phoneDown, setPhoneDown] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);

  useEffect(() => {
    if (game) store.track('game_viewed', { game: game.id });
  }, [game, store]);

  if (!child || !game) return <Navigate to="/today" replace />;
  const status = dayStatus(day, state);
  if (status === 'locked' || status === 'waiting') return <Navigate to="/journey" replace />;
  const isReplay = status === 'done';
  const band = getBand(child.band).band;
  const safetyIsNone = /^none\.?$/i.test(game.safety.trim());

  async function share() {
    const text = [
      `Today’s PlayGrow game: ${game?.title}${game?.titleLocal ? ` (${game.titleLocal})` : ''}`,
      `You need: ${plain(game?.materials ?? '')}`,
      ...(game?.steps ?? []).map((s, i) => `${i + 1}. ${plain(s)}`),
      `⚠ ${plain(game?.safety ?? '')}`,
    ].join('\n');
    store.track('share_card_sent', { game: game?.id ?? '' });
    if (navigator.share) {
      try {
        await navigator.share({ title: game?.title, text });
        return;
      } catch {
        /* user cancelled */
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  }

  return (
    <div className="pb-24">
      <div className="mb-4 flex items-center justify-between">
        <Link
          to={isReplay ? '/journey' : '/today'}
          className="-ml-2 inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-sm font-semibold text-ink-2 hover:bg-paper-2"
        >
          <ArrowLeft className="size-4" /> Back
        </Link>
        <button
          type="button"
          onClick={share}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-neel hover:bg-neel-soft"
        >
          <Share2 className="size-4" /> Share with family
        </button>
      </div>

      <header className="animate-rise mb-5 space-y-3">
        <p className="text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase">
          {kids.length > 1 ? `${child.nickname} · ` : ''}Day {day}
          {isReplay ? ' · Replay' : ''} · {band.name}
        </p>
        <h1 className="text-[36px] leading-[1.05] font-semibold">{game.title}</h1>
        {game.titleLocal ? <p className="-mt-1 text-lg text-ink-3 italic">{game.titleLocal}</p> : null}
        <div className="flex flex-wrap items-center gap-2">
          <AreaChip area={game.area} />
          {game.secondaryAreas.map((a) => (
            <AreaChip key={a} area={a} />
          ))}
          <span className="rounded-full bg-paper-2 px-2.5 py-1 text-xs font-semibold text-ink-2">
            {game.duration}
          </span>
        </div>
        <details className="group rounded-2xl bg-card px-4 py-3 shadow-card">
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
      </header>

      <div className="space-y-4">
        <Section title="Before you start" icon={<ShieldAlert className="size-4" />} tone="terra">
          <dl className="space-y-3 text-[15px] leading-relaxed">
            <div>
              <dt className="font-semibold">You need</dt>
              <dd className="text-ink-2">
                <Md text={game.materials} />
              </dd>
            </div>
            {game.setup ? (
              <div>
                <dt className="font-semibold">Setup</dt>
                <dd className="text-ink-2">
                  <Md text={game.setup} />
                </dd>
              </div>
            ) : null}
          </dl>
          <div className="mt-4 rounded-2xl bg-terra-soft px-4 py-3 text-[15px] leading-relaxed">
            <p className="font-semibold">⚠ Safety</p>
            {!safetyIsNone ? (
              <p className="text-ink-2">
                <Md text={game.safety} />
              </p>
            ) : null}
            <p className="mt-1 text-ink-2">
              <Md text={band.standingSafety} />
            </p>
          </div>
        </Section>

        <VoiceNote game={game} language={profile?.language ?? 'hi'} />

        <Section title="How to play" icon={<Sparkles className="size-4" />}>
          <ol className="space-y-3">
            {game.steps.map((s, i) => (
              <li key={s} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-neel text-sm font-bold text-on-neel">
                  {i + 1}
                </span>
                <p className="pt-0.5 text-[15px] leading-relaxed text-ink-2">
                  <Md text={s} />
                </p>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs text-ink-3">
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

        {game.inclusion ? <Tip label="Every child can play" text={game.inclusion} /> : null}
        {game.bonus ? <Tip label="Bonus moment" text={game.bonus} /> : null}
      </div>

      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-paper/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-xl gap-3 px-5 pt-3">
          <Button variant="secondary" className="flex-1" onClick={() => setPhoneDown(true)}>
            <MoonStar className="size-4" /> Phone-Down
          </Button>
          {isReplay ? (
            <Link
              to="/journey"
              className="inline-flex h-12 flex-1 items-center justify-center rounded-full bg-neel font-semibold text-on-neel"
            >
              Done
            </Link>
          ) : (
            <Button className="flex-1" onClick={() => setFinishOpen(true)}>
              <Check className="size-4" /> We played!
            </Button>
          )}
        </div>
      </div>

      {phoneDown ? (
        <PhoneDown
          game={game}
          onExit={(completed) => {
            setPhoneDown(false);
            if (completed && !isReplay) setFinishOpen(true);
          }}
        />
      ) : null}
      {!isReplay ? (
        <FinishSheet
          open={finishOpen}
          onClose={() => setFinishOpen(false)}
          game={game}
          childId={child.id}
          childName={child.nickname}
          existing={plays.find((p) => p.day === day)}
        />
      ) : null}
    </div>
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
    <Card as="section" className="p-5">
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

/* ---------------------------------------------------- 3-tap feedback */

const WHO: [Who, string][] = [
  ['mummy', 'Mummy'],
  ['papa', 'Papa'],
  ['grandparent', 'Dadi / Nani'],
  ['sibling', 'Sibling'],
  ['other', 'Other'],
];
const JOY: [Enjoyment, string, string][] = [
  ['happy', '😀', 'Loved it'],
  ['neutral', '😐', 'Okay'],
  ['sad', '☹️', 'Not really'],
];
const FIT: [LevelFit, string, string][] = [
  ['easy', '😴', 'Too easy'],
  ['right', '😊', 'Just right'],
  ['hard', '😣', 'Too hard'],
];

function Choice<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: [T, string, string?][];
  value: T | null;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-ink-2">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([v, a, b]) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            onClick={() => onChange(v)}
            className={cx(
              'flex min-h-11 items-center gap-1.5 rounded-2xl border px-3.5 text-sm font-semibold transition',
              value === v ? 'border-neel bg-neel-soft text-neel' : 'border-line bg-card text-ink-2',
            )}
          >
            {b ? <span className="text-lg">{a}</span> : a}
            {b ? <span>{b}</span> : null}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function FinishSheet({
  open,
  onClose,
  game,
  childId,
  childName,
  existing,
}: {
  open: boolean;
  onClose: () => void;
  game: Game;
  childId: string;
  childName: string;
  existing?: PlayRow;
}) {
  const { store, today, refresh } = useFamily();
  const navigate = useNavigate();
  const [play, setPlay] = useState<PlayRow | null>(existing ?? null);
  const [who, setWho] = useState<Who | null>(null);
  const [joy, setJoy] = useState<Enjoyment | null>(null);
  const [fit, setFit] = useState<LevelFit | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const lesson = getMicroLesson(game.microLesson);

  async function log(version: 'full' | 'short') {
    setBusy(true);
    setError(null);
    try {
      const p = await store.logPlay({ childId, day: game.day, gameId: game.id, playedOn: today, version });
      store.track('play_logged', { version, day: game.day });
      setPlay(p);
    } catch (err) {
      setError(err instanceof UserFacingError ? err.message : 'Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function saveFeedback() {
    if (!play) return;
    setBusy(true);
    try {
      await store.saveFeedback(play.id, { who, enjoyment: joy, levelFit: fit, note: note.trim() || null });
      store.track('feedback_submitted', { day: game.day });
      setSaved(true);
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
            The 5-minute version
          </Button>
          <p className="text-center text-xs text-ink-3">Both count. Short days are real days.</p>
          {error ? <Notice tone="warn">{error}</Notice> : null}
        </div>
      ) : (
        <div className="space-y-5">
          <Choice label="Did your child enjoy it?" options={JOY} value={joy} onChange={setJoy} />
          <Choice label="The level was…" options={FIT} value={fit} onChange={setFit} />
          <Choice
            label="Who played?"
            options={WHO.map(([v, l]) => [v, l] as [Who, string])}
            value={who}
            onChange={setWho}
          />
          <div>
            <label htmlFor="moment" className="mb-2 block text-sm font-semibold text-ink-2">
              Moment Note <span className="font-normal text-ink-3">(optional, only you can see it)</span>
            </label>
            <textarea
              id="moment"
              maxLength={280}
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What did you notice today?"
              className="block w-full rounded-2xl border border-line bg-card p-3 text-[15px] focus:border-neel focus:outline-none focus:ring-4 focus:ring-neel/15"
            />
            <p className="mt-1 text-right text-xs text-ink-3">{note.length}/280</p>
          </div>
          {error ? <Notice tone="warn">{error}</Notice> : null}
          <Button size="lg" busy={busy} onClick={saveFeedback}>
            Save
          </Button>
          <button
            type="button"
            className="w-full text-center text-sm font-semibold text-ink-3"
            onClick={close}
          >
            Skip for now
          </button>
        </div>
      )}
    </Sheet>
  );
}
