import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { type Account, type Child, type Play, type Profile, type Store, store } from '../data';
import { SYNCED_EVENT } from '../data/offline';
import { journeyState, pilotDate } from '../domain/journey';

interface FamilyValue {
  store: Store;
  account: Account | null;
  accountLoading: boolean;
  profile: Profile | null;
  consented: boolean;
  researchOptIn: boolean;
  surveysAnswered: string[];
  loadFailed: boolean;
  children: Child[];
  plays: Play[];
  loading: boolean;
  today: string;
  activeChildId: string | null;
  setActiveChildId: (id: string) => void;
  refresh: () => Promise<void>;
  /** True while signing out or deleting the account, so nothing redirects to sign-in. */
  leaving: boolean;
  /** Runs a sign-out or account deletion, then reloads on the home page. */
  leaveAccount: (action: () => Promise<void>) => Promise<void>;
}

const FamilyContext = createContext<FamilyValue | null>(null);
const ACTIVE_KEY = 'playgrow-active-child';

function readActive() {
  try {
    return localStorage.getItem(ACTIVE_KEY);
  } catch {
    return null;
  }
}

/** Ticks over at local midnight so "today" stays correct if the app stays open. */
function useToday() {
  const [today, setToday] = useState(() => pilotDate());
  useEffect(() => {
    const id = setInterval(() => {
      const d = pilotDate();
      setToday((prev) => (prev === d ? prev : d));
    }, 30_000);
    const onVisible = () => setToday(pilotDate());
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
  return today;
}

// main.tsx only renders the provider when a store exists.
const s = store as Store;

export function FamilyProvider({ children: node }: { children: ReactNode }) {
  const qc = useQueryClient();
  const today = useToday();
  const [activeChildId, setActive] = useState<string | null>(readActive);
  const [leaving, setLeaving] = useState(false);

  const accountQ = useQuery({
    queryKey: ['account'],
    queryFn: () => s.getAccount(),
    staleTime: Number.POSITIVE_INFINITY,
  });
  useEffect(
    () =>
      s.onAccountChange((a) => {
        qc.setQueryData(['account'], a);
        void qc.invalidateQueries({ queryKey: ['family'] });
      }),
    [qc],
  );
  const account = accountQ.data ?? null;
  const uid = account?.id ?? null;
  const enabled = Boolean(uid);

  const profileQ = useQuery({ queryKey: ['family', uid, 'profile'], queryFn: () => s.getProfile(), enabled });
  const consentQ = useQuery({
    queryKey: ['family', uid, 'consent'],
    queryFn: () => s.getConsentState(),
    enabled,
  });
  // Not part of the loading gate: a survey hiccup must never block today's game.
  const surveysQ = useQuery({
    queryKey: ['family', uid, 'surveys'],
    queryFn: () => s.listSurveys(),
    enabled,
    retry: false,
  });
  // Games finished offline have now reached the server: show the true state.
  useEffect(() => {
    const onSynced = () => void qc.invalidateQueries({ queryKey: ['family'] });
    window.addEventListener(SYNCED_EVENT, onSynced);
    return () => window.removeEventListener(SYNCED_EVENT, onSynced);
  }, [qc]);
  const childrenQ = useQuery({
    queryKey: ['family', uid, 'children'],
    queryFn: () => s.listChildren(),
    enabled,
  });
  const playsQ = useQuery({ queryKey: ['family', uid, 'plays'], queryFn: () => s.listPlays(), enabled });

  const kids = childrenQ.data ?? [];
  const resolvedActive = kids.some((c) => c.id === activeChildId) ? activeChildId : (kids[0]?.id ?? null);

  const value = useMemo<FamilyValue>(
    () => ({
      store: s,
      account,
      accountLoading: accountQ.isPending,
      profile: profileQ.data ?? null,
      consented: consentQ.data?.consented ?? false,
      researchOptIn: consentQ.data?.researchOptIn ?? false,
      surveysAnswered: surveysQ.data ?? [],
      // A failed load (no internet and nothing saved) is not the same as "no children yet".
      loadFailed: Boolean(childrenQ.isError || consentQ.isError || profileQ.isError || playsQ.isError),
      children: kids,
      plays: playsQ.data ?? [],
      loading:
        enabled && (profileQ.isPending || consentQ.isPending || childrenQ.isPending || playsQ.isPending),
      today,
      activeChildId: resolvedActive,
      setActiveChildId: (id) => {
        setActive(id);
        try {
          localStorage.setItem(ACTIVE_KEY, id);
        } catch {
          /* ignore */
        }
      },
      refresh: () => qc.invalidateQueries({ queryKey: ['family'] }),
      leaving,
      leaveAccount: async (action) => {
        setLeaving(true);
        try {
          await action();
          // Full reload: clears every cached family query from memory.
          window.location.replace('/');
        } catch (err) {
          setLeaving(false);
          throw err;
        }
      },
    }),
    [
      account,
      accountQ.isPending,
      profileQ,
      consentQ,
      surveysQ.data,
      childrenQ.isError,
      kids,
      playsQ,
      enabled,
      childrenQ.isPending,
      today,
      resolvedActive,
      qc,
      leaving,
    ],
  );

  return <FamilyContext.Provider value={value}>{node}</FamilyContext.Provider>;
}

export function useFamily() {
  const v = useContext(FamilyContext);
  if (!v) throw new Error('useFamily outside FamilyProvider');
  return v;
}

export function useChildJourney(child: Child | undefined) {
  const { plays, today } = useFamily();
  return useMemo(() => {
    const childPlays = child ? plays.filter((p) => p.childId === child.id).sort((a, b) => a.day - b.day) : [];
    return { plays: childPlays, state: journeyState(childPlays, today) };
  }, [child, plays, today]);
}
