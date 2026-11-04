import { CheckCircle2 } from 'lucide-react';
import {
  type CSSProperties,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CalmSheet, SosSheet } from '../components/Helpers';
import { CALM_FROM_DAY, journeyState, SOS_FROM_DAY } from '../domain/journey';
import { useFamily } from './family';

interface AppUi {
  sosUnlocked: boolean;
  calmUnlocked: boolean;
  openSos: () => void;
  openCalm: () => void;
  toast: (message: string) => void;
  celebrate: () => void;
}

const Ctx = createContext<AppUi | null>(null);

/** App-wide helpers: SOS / Calm Corner sheets, toasts and the celebration burst. */
export function AppUiProvider({ children }: { children: ReactNode }) {
  const { children: kids, plays, today, store } = useFamily();
  const [sos, setSos] = useState(false);
  const [calm, setCalm] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);
  const toastTimer = useRef<number | null>(null);

  // Features unlock by journey progress (Doc 08): SOS from Day 3, Calm Corner from Day 11.
  const reached = Math.max(
    0,
    ...kids.map(
      (k) =>
        journeyState(
          plays.filter((p) => p.childId === k.id),
          today,
        ).reachedDay,
    ),
  );
  const bands = [...new Set(kids.map((k) => k.band))];

  const toast = useCallback((message: string) => {
    setToastMsg(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2800);
  }, []);

  const value = useMemo<AppUi>(
    () => ({
      sosUnlocked: reached >= SOS_FROM_DAY,
      calmUnlocked: reached >= CALM_FROM_DAY,
      openSos: () => {
        setSos(true);
        store.track('busy_sos_opened');
      },
      openCalm: () => {
        setCalm(true);
        store.track('calm_corner_opened');
      },
      toast,
      celebrate: () => setBurst((b) => b + 1),
    }),
    [reached, store, toast],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <SosSheet open={sos} bands={bands} onClose={() => setSos(false)} />
      <CalmSheet open={calm} bands={bands} onClose={() => setCalm(false)} />
      {burst ? <Confetti key={burst} /> : null}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 md:bottom-8"
      >
        {toastMsg ? (
          <p className="animate-rise flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-paper shadow-lift">
            <CheckCircle2 className="size-4 text-haldi" /> {toastMsg}
          </p>
        ) : null}
      </div>
    </Ctx.Provider>
  );
}

export function useAppUi() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppUi outside AppUiProvider');
  return v;
}

const CONFETTI_COLORS = ['#f2b33d', '#31409a', '#c4532c', '#2f7a50', '#c84b74', '#8f9cf2'];

/** A short, light confetti burst (pure CSS, ~40 pieces, skipped for reduced motion). */
function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 40 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 0.25,
        duration: 1.6 + Math.random() * 1.2,
        drift: (Math.random() - 0.5) * 160,
        rotate: Math.random() * 720 - 360,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        round: i % 3 === 0,
      })),
    [],
  );
  return (
    <div aria-hidden className="confetti pointer-events-none fixed inset-0 z-[70] overflow-hidden">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="confetti-piece"
          style={
            {
              left: `${p.left}%`,
              background: p.color,
              borderRadius: p.round ? '999px' : '2px',
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.duration}s`,
              '--drift': `${p.drift}px`,
              '--spin': `${p.rotate}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
