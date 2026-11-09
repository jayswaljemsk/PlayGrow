import { Headphones, Pause, Play as PlayIcon, Wind } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useFamily } from '../app/family';
import { getBand, SOS_SAFETY, SOS_STARTERS } from '../content';
import type { BandId, Game } from '../content/types';
import type { Language } from '../data';
import { gameAudioFile, lessonAudioFile } from '../domain/audio';
import { durationMinutes } from '../domain/journey';
import { isAudioSaved, saveAudio } from '../lib/audioCache';
import { useBackToClose } from '../lib/backToClose';
import { config } from '../lib/env';
import { useDialogFocus } from '../lib/useDialogFocus';
import { TourCue } from './QuickTour';
import { cx, Md, Notice, Sheet } from './ui';

/* ------------------------------------------------------------------ SOS */

export function SosSheet({ open, onClose, bands }: { open: boolean; onClose: () => void; bands: BandId[] }) {
  const starters = SOS_STARTERS.filter((s) => s.bands.some((b) => bands.includes(b)));
  return (
    <Sheet open={open} onClose={onClose} title="Busy Parent SOS">
      <p className="mb-4 text-[15px] leading-relaxed text-ink-2">
        Need 15 minutes? Pick one setup your child can play{' '}
        <strong className="text-ink">near you, in sight</strong>. Every few minutes, say one thing about what
        they’re doing: “Wow, three towers!”
      </p>
      <ul className="space-y-3">
        {starters.map((s) => (
          <li key={s.id} className="rounded-2xl bg-card p-4 shadow-card">
            <p className="font-semibold">{s.title}</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-2">{s.setup}</p>
          </li>
        ))}
      </ul>
      <div className="mt-4">
        <Notice tone="warn">⚠ {SOS_SAFETY}</Notice>
      </div>
      <p className="mt-3 text-xs text-ink-3">
        It won’t work every time, and that’s okay. Every time it does is one less screen moment.
      </p>
    </Sheet>
  );
}

/* ---------------------------------------------------------- Calm Corner */

export function CalmSheet({ open, onClose, bands }: { open: boolean; onClose: () => void; bands: BandId[] }) {
  const [phase, setPhase] = useState<'in' | 'out'>('in');
  useEffect(() => {
    if (!open) return;
    const id = setInterval(() => setPhase((p) => (p === 'in' ? 'out' : 'in')), 4000);
    return () => clearInterval(id);
  }, [open]);
  // The breathing tools each band practised on Day 11 (FC3), taken from the scripts.
  const tools = bands
    .map((b) => getBand(b).games[10]?.extras.find((x) => /^Then:/i.test(x.label)))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
  return (
    <Sheet open={open} onClose={onClose} title="Calm Corner">
      <div className="flex flex-col items-center py-4">
        <div className="relative grid size-52 place-items-center">
          <div className="animate-breathe absolute inset-0 rounded-full bg-neel-soft" />
          <div className="animate-breathe absolute inset-6 rounded-full bg-neel/20 [animation-delay:-0.4s]" />
          <span className="relative font-display text-2xl font-semibold text-neel">
            {phase === 'in' ? 'Saans andar…' : 'Saans bahar…'}
          </span>
        </div>
        <p className="mt-4 text-center text-sm text-ink-2">
          Breathe with your child: in as the circle grows, out as it shrinks.
        </p>
      </div>
      <ol className="space-y-2 text-[15px] leading-relaxed text-ink-2">
        <li>
          <strong className="text-ink">1. Stay close and calm.</strong> Get down to your child’s level.
        </li>
        <li>
          <strong className="text-ink">2. Name the feeling.</strong> “Tumhe gussa aa raha hai, kyunki tower
          gir gaya.”
        </li>
        <li>
          <strong className="text-ink">3. Calm down together</strong> with a tool you practised: balloon
          breath, teddy breathing, or a hug.
        </li>
        <li>
          <strong className="text-ink">4. Talk after the storm,</strong> when everyone is calm again.
        </li>
      </ol>
      {tools.map((t) => (
        <div key={t.label} className="mt-4 rounded-2xl bg-card p-4 shadow-card">
          <p className="flex items-center gap-2 font-semibold">
            <Wind className="size-4 text-neel" /> {t.label.replace(/^Then:\s*/i, '')}
          </p>
          {t.text ? <Md text={t.text} className="mt-1 block text-sm leading-relaxed text-ink-2" /> : null}
          {t.items.length ? (
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink-2">
              {t.items.map((i) => (
                <li key={i}>
                  <Md text={i} />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ))}
    </Sheet>
  );
}

/* ------------------------------------------------------ Voice note */

/** Whether a recording exists, and playing it. A note played once is saved for offline replays. */
function useRecording(src: string, onPlay: () => void, onStarted?: () => void) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [playing, setPlaying] = useState(false);
  const [playFailed, setPlayFailed] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let alive = true;
    setAvailable(null);
    setPlaying(false);
    setPlayFailed(false);
    // A saved note plays with no signal, so only ask the server about the others.
    isAudioSaved(src)
      .then(async (saved) => {
        if (saved) return true;
        const r = await fetch(src, { method: 'HEAD' });
        return r.ok && (r.headers.get('content-type') ?? '').startsWith('audio/');
      })
      .then((ok) => alive && setAvailable(ok))
      .catch(() => alive && setAvailable(false));
    return () => {
      alive = false;
      audio.current?.pause();
    };
  }, [src]);

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) {
      setPlayFailed(false);
      a.play().catch(() => setPlayFailed(true));
      void saveAudio(src);
      onPlay();
    } else a.pause();
  };

  const element = available ? (
    // biome-ignore lint/a11y/useMediaCaption: the full script is always available as text beside the player
    <audio
      ref={audio}
      src={src}
      crossOrigin="anonymous"
      preload="none"
      onPlay={() => setPlaying(true)}
      onPlaying={onStarted}
      onPause={() => setPlaying(false)}
      onEnded={() => setPlaying(false)}
    />
  ) : null;

  return { available, playing, playFailed, toggle, element };
}

/** A parent micro-lesson's recording. Shows nothing until one exists: the lesson is already on screen as text. */
export function LessonVoice({ lessonId, language }: { lessonId: string; language: Language }) {
  const { store } = useFamily();
  const src = `${config.audioBaseUrl}/${lessonAudioFile(lessonId, language)}`;
  const { available, playing, playFailed, toggle, element } = useRecording(src, () =>
    store.track('audio_played', { lesson: lessonId, lang: language }),
  );
  if (!available) return null;
  return (
    <div className="mt-3 flex items-center gap-3">
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? 'Pause this tip' : 'Listen to this tip'}
        className="grid size-10 shrink-0 place-items-center rounded-full bg-neel text-on-neel"
      >
        {playing ? <Pause className="size-4" /> : <PlayIcon className="ml-0.5 size-4" />}
      </button>
      <span className="text-sm text-ink-2">
        {playFailed ? 'Couldn’t play this just now.' : 'Listen · about a minute'}
      </span>
      {element}
    </div>
  );
}

export function VoiceNote({
  game,
  language,
  practice = false,
  onTourReady,
}: {
  game: Game;
  language: Language;
  practice?: boolean;
  onTourReady?: () => void;
}) {
  const { store } = useFamily();
  const [lang, setLang] = useState<Language>(language);
  const [showText, setShowText] = useState(false);
  const src = `${config.audioBaseUrl}/${gameAudioFile(game.id, lang)}`;
  const { available, playing, playFailed, toggle, element } = useRecording(
    src,
    () => {
      if (!practice) store.track('audio_played', { game: game.id, lang });
    },
    onTourReady,
  );

  const canPlay = available && !playFailed;
  function toggleScript() {
    setShowText(!showText);
    if (!showText) onTourReady?.();
  }

  return (
    <div className="rounded-3xl bg-neel-soft p-4">
      {onTourReady ? (
        <div className="mb-3">
          <TourCue step={2} target={canPlay ? 'voice-play' : 'voice-script'} scroll>
            {canPlay ? (
              <>
                Tap <strong>Play</strong> on the Voice note, or{' '}
                <button
                  type="button"
                  className="tap font-semibold text-neel underline"
                  onClick={toggleScript}
                >
                  read instead
                </button>
                .
              </>
            ) : (
              <>
                Tap <strong>Read the script</strong> for the game instructions.
              </>
            )}
          </TourCue>
        </div>
      ) : null}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={available ? toggle : toggleScript}
          data-tour-target="voice-play"
          className="grid size-12 shrink-0 place-items-center rounded-full bg-neel text-on-neel shadow-lift"
          aria-label={
            available ? (playing ? 'Pause voice note' : 'Play voice note') : 'Read the voice script'
          }
        >
          {available ? (
            playing ? (
              <Pause className="size-5" />
            ) : (
              <PlayIcon className="ml-0.5 size-5" />
            )
          ) : (
            <Headphones className="size-5" />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Voice note</p>
          <p className="text-sm text-ink-2">
            {playFailed
              ? 'Couldn’t play this just now. You can read it below instead.'
              : available === null
                ? 'Getting the recording…'
                : available
                  ? 'About 40 seconds. Listen, then play.'
                  : 'Recording coming soon. Tap to read it instead.'}
          </p>
        </div>
        <fieldset
          className="flex rounded-full bg-card p-1 text-xs font-semibold"
          aria-label="Voice note language"
        >
          {(['hi', 'en'] as const).map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={lang === l}
              onClick={() => setLang(l)}
              className={cx(
                'tap min-w-9 rounded-full px-2.5 py-2',
                lang === l ? 'bg-neel text-on-neel' : 'text-ink-3',
              )}
            >
              {l === 'hi' ? 'HI' : 'EN'}
            </button>
          ))}
        </fieldset>
      </div>
      {element}
      <button
        type="button"
        onClick={toggleScript}
        data-tour-target="voice-script"
        className="tap mt-3 rounded text-sm font-semibold text-neel"
      >
        {showText ? 'Hide the script' : 'Read the script'}
      </button>
      {showText ? (
        <p
          className="mt-2 text-[15px] leading-relaxed text-ink-2"
          data-tour-context={practice ? 3 : undefined}
        >
          {game.audioScript[lang]}
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------ Phone-Down Mode */

function chime() {
  try {
    const ctx = new AudioContext();
    const notes = [659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      const t = ctx.currentTime + i * 0.35;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 1.7);
    });
    setTimeout(() => void ctx.close(), 3000);
  } catch {
    /* audio not available */
  }
}

export function PhoneDown({
  game,
  onExit,
  practice = false,
}: {
  game: Game;
  onExit: (completed: boolean) => void;
  practice?: boolean;
}) {
  const { store } = useFamily();
  const minutes = durationMinutes(game.duration);
  const [elapsed, setElapsed] = useState(0);
  const [chimed, setChimed] = useState(false);
  const chimedRef = useRef(chimed);
  chimedRef.current = chimed;
  const [holding, setHolding] = useState(false);
  const holdTimer = useRef<number | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  useDialogFocus(dialog);
  useBackToClose(() => onExit(chimedRef.current));

  useEffect(() => {
    if (!practice) store.track('phone_down_started', { game: game.id });
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock
      ?.request('screen')
      .then((l) => {
        lock = l;
      })
      .catch(() => {});
    const start = Date.now();
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => {
      clearInterval(id);
      void lock?.release();
    };
  }, [store, game.id, practice]);

  useEffect(() => {
    if (!chimed && elapsed >= minutes * 60) {
      setChimed(true);
      chime();
      if (!practice) store.track('phone_down_completed', { game: game.id });
    }
  }, [elapsed, minutes, chimed, store, game.id, practice]);

  const startHold = () => {
    setHolding(true);
    holdTimer.current = window.setTimeout(() => onExit(chimed), 900);
  };
  const endHold = () => {
    setHolding(false);
    if (holdTimer.current) clearTimeout(holdTimer.current);
  };

  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');
  // Portal to <body>: the animated page wrapper would otherwise trap a fixed overlay.
  return createPortal(
    <div
      ref={dialog}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex h-dvh flex-col items-center justify-between bg-black px-6 py-12 text-[#e9e3d6] outline-none [@media(max-height:600px)]:py-3"
      data-overlay
      role="dialog"
      aria-modal="true"
      aria-label="Phone-Down Mode"
    >
      <p className="shrink-0 text-sm tracking-[0.2em] uppercase opacity-50 [@media(max-height:600px)]:hidden">
        Phone-Down Mode
      </p>
      {/* On a short screen this scrolls, so the way back is always visible. */}
      <div className="flex min-h-0 w-full flex-1 flex-col items-center overflow-y-auto">
        <div className="my-auto flex flex-col items-center">
          <div className="relative grid size-56 place-items-center [@media(max-height:600px)]:size-44">
            <div className="animate-breathe absolute inset-0 rounded-full bg-[#31409a]/25" />
            <div className="relative text-center">
              <p className="font-display text-5xl tabular-nums opacity-80 [@media(max-height:600px)]:text-3xl">
                {mm}:{ss}
              </p>
              <p className="mt-1 text-sm opacity-50 [@media(max-height:600px)]:text-xs">
                {chimed ? 'Time to wrap up with a hug!' : `Soft chime at ${minutes} min`}
              </p>
            </div>
          </div>
          <p className="mt-8 max-w-xs text-center font-display text-2xl leading-snug opacity-80 [@media(max-height:600px)]:mt-2 [@media(max-height:600px)]:text-lg">
            Put the phone face down. {game.title}, together.
          </p>
        </div>
      </div>
      {practice ? (
        <div className="w-full max-w-md shrink-0">
          <TourCue step={4}>
            This is where you set the phone aside and play. For practice, <strong>press and hold</strong>{' '}
            below to come back now.
          </TourCue>
        </div>
      ) : null}
      <button
        type="button"
        data-tour-target={practice ? 4 : undefined}
        onPointerDown={startHold}
        onPointerUp={endHold}
        onPointerLeave={endHold}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          // Focus goes back to the opening button, and this key press must not press that too.
          e.preventDefault();
          onExit(chimed);
        }}
        className={cx(
          'relative mt-3 h-14 w-64 shrink-0 overflow-hidden rounded-full border border-white/15 text-sm font-semibold',
          !practice && 'opacity-60',
        )}
      >
        <span
          className="absolute inset-y-0 left-0 bg-white/15 transition-[width] ease-linear"
          style={{ width: holding ? '100%' : '0%', transitionDuration: holding ? '900ms' : '150ms' }}
        />
        <span className="relative">Press and hold to come back</span>
      </button>
    </div>,
    document.body,
  );
}
