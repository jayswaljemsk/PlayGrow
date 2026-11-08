import { BookHeart, LifeBuoy, Map as MapIcon, Plus, Sun, Users, WifiOff, Wind } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router';
import { ChildAvatar, ChildSwitcher } from '../components/ChildSwitcher';
import { cx, Logo } from '../components/ui';
import { getBand } from '../content';
import { tabSlide } from '../domain/gestures';
import { journeyState } from '../domain/journey';
import { DemoBanner, FullPageSpinner, LoadFailed } from './chrome';
import { useFamily } from './family';
import { PullIndicator, prepareTabSlide, scrollTopIfCurrent, TAB_PATHS, useShellGestures } from './gestures';
import { AppUiProvider, useAppUi } from './ui';

/** Gate: signed in → consented → at least one child. Otherwise route to the right step. */
export function RequireFamily({ children }: { children: ReactNode }) {
  const {
    account,
    accountLoading,
    loading,
    loadFailed,
    consented,
    children: kids,
    profile,
    leaving,
  } = useFamily();
  const location = useLocation();
  if (accountLoading || (account && loading)) return <FullPageSpinner />;
  if (!account) {
    if (leaving) return <FullPageSpinner />;
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  }
  // Without this, a failed load looks like "no children" and restarts onboarding.
  if (loadFailed) return <LoadFailed />;
  if (!consented || kids.length === 0 || !profile) return <Navigate to="/welcome" replace />;
  return <>{children}</>;
}

/** Tells the parent they're offline and that saving will catch up by itself. */
function OfflineBanner() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  if (online) return null;
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 bg-ink px-4 py-1.5 text-center text-xs font-medium text-paper"
    >
      <WifiOff className="size-3.5" /> You’re offline. Today’s game still works, and we’ll save when you’re
      back.
    </div>
  );
}

const TABS = [
  { to: '/today', label: 'Today', icon: Sun },
  { to: '/journey', label: 'Journey', icon: MapIcon },
  { to: '/moments', label: 'Moments', icon: BookHeart },
  { to: '/family', label: 'Family', icon: Users },
];

/**
 * Responsive shell:
 * - phone (< md): top bar + bottom tab bar
 * - tablet (md): slim icon rail on the left
 * - desktop (lg+): full sidebar with children and quick actions
 */
export function AppShell() {
  return (
    <RequireFamily>
      <AppUiProvider>
        <ShellLayout />
      </AppUiProvider>
    </RequireFamily>
  );
}

function ShellLayout() {
  const { refresh } = useFamily();
  const main = useRef<HTMLElement>(null);
  const { pull, refreshing } = useShellGestures(main, refresh, TAB_PATHS);
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[96px_minmax(0,1fr)] lg:grid-cols-[272px_minmax(0,1fr)]">
      <Sidebar />
      <div className="flex min-h-dvh min-w-0 flex-col overflow-x-clip">
        <OfflineBanner />
        <DemoBanner />
        {/* Top bar: phone and tablet (desktop has the sidebar) */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line/50 bg-paper/85 px-5 py-3 backdrop-blur-md [view-transition-name:top-bar] lg:hidden">
          <Link to="/today" aria-label="PlayGrow home" className="md:hidden">
            {/* Mark only on narrow phones so the child switcher has room. */}
            <span className="sm:hidden">
              <Logo withWord={false} />
            </span>
            <span className="hidden sm:inline">
              <Logo />
            </span>
          </Link>
          <span className="hidden md:block" />
          <ChildSwitcher />
        </header>
        <PullIndicator pull={pull} refreshing={refreshing} />
        {/* touch-action: the browser keeps up-and-down scrolling, the app handles sideways swipes. */}
        <main
          ref={main}
          className="mx-auto w-full max-w-xl flex-1 touch-pan-y px-5 pt-5 pb-28 [view-transition-name:page] md:max-w-3xl md:px-8 md:pb-12 lg:max-w-6xl lg:px-10 lg:pt-8"
        >
          <PageTransition>
            <Outlet />
          </PageTransition>
        </main>
      </div>
      <BottomTabs />
    </div>
  );
}

function PageTransition({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const previous = useRef<string | null>(null);
  const from = previous.current;
  // Opening a topic page (Family → Children) moves forward; returning moves back.
  const slide =
    tabSlide(from, pathname) ??
    (from && pathname.startsWith(`${from}/`) ? 'left' : from?.startsWith(`${pathname}/`) ? 'right' : null);
  useEffect(() => {
    previous.current = pathname;
  }, [pathname]);
  // Every new page starts at the top (the browser would otherwise keep the
  // previous page's scroll position, e.g. Family opening half-way down).
  // biome-ignore lint/correctness/useExhaustiveDependencies: must re-run whenever the page changes
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    // Moving between tabs slides in from that side; anything else fades. The slide only
    // lasts while it runs, so fixed bars inside a page are never trapped afterwards.
    <div
      key={pathname}
      className={
        slide === 'left' ? 'animate-tab-left' : slide === 'right' ? 'animate-tab-right' : 'animate-fade'
      }
    >
      {children}
    </div>
  );
}

function BottomTabs() {
  const { pathname } = useLocation();
  // Game and survey pages are focus modes: tabs would only distract.
  if (pathname.startsWith('/play/') || pathname.startsWith('/survey/')) return null;
  return (
    <nav
      aria-label="Main"
      className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-line/70 bg-paper/90 backdrop-blur-md [view-transition-name:tab-bar] md:hidden"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-4 px-2 pt-2">
        {TABS.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              viewTransition
              onClick={(e) => {
                if (scrollTopIfCurrent(pathname, to)) {
                  e.preventDefault();
                  return;
                }
                const direction = tabSlide(pathname, to);
                if (direction) prepareTabSlide(direction);
              }}
              className={({ isActive }) =>
                cx(
                  'flex flex-col items-center gap-1 rounded-2xl py-1.5 text-[11px] font-semibold transition active:scale-95',
                  isActive ? 'text-neel' : 'text-ink-3 hover:text-ink-2',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cx(
                      'grid h-8 w-14 place-items-center rounded-full transition',
                      isActive && 'bg-neel-soft',
                    )}
                  >
                    <Icon className="size-[20px]" strokeWidth={isActive ? 2.4 : 2} />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Sidebar() {
  const { pathname } = useLocation();
  const { sosUnlocked, calmUnlocked, openSos, openCalm } = useAppUi();
  const { profile, account } = useFamily();
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line/70 bg-paper-2/50 md:flex">
      <div className="flex h-20 items-center justify-center px-5 lg:justify-start">
        <Link to="/today" aria-label="PlayGrow home">
          <span className="lg:hidden">
            <Logo withWord={false} />
          </span>
          <span className="hidden lg:inline">
            <Logo />
          </span>
        </Link>
      </div>

      <nav aria-label="Main" className="px-3">
        <ul className="space-y-1">
          {TABS.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                onClick={(e) => {
                  if (scrollTopIfCurrent(pathname, to)) e.preventDefault();
                }}
                className={({ isActive }) =>
                  cx(
                    'group flex flex-col items-center gap-1 rounded-2xl px-2 py-2.5 text-[11px] font-semibold transition lg:flex-row lg:gap-3 lg:px-4 lg:text-[15px]',
                    isActive ? 'bg-neel text-on-neel shadow-lift' : 'text-ink-2 hover:bg-card',
                  )
                }
              >
                <Icon className="size-5 shrink-0" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-6 hidden px-3 lg:block">
        <p className="mb-2 px-4 text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase">Children</p>
        <SidebarChildren />
      </div>

      {sosUnlocked || calmUnlocked ? (
        <div className="mt-6 space-y-2 px-3">
          <p className="mb-2 hidden px-4 text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase lg:block">
            Right now
          </p>
          {sosUnlocked ? (
            <SideAction
              icon={<LifeBuoy className="size-5" />}
              label="Busy Parent SOS"
              tone="terra"
              onClick={openSos}
            />
          ) : null}
          {calmUnlocked ? (
            <SideAction
              icon={<Wind className="size-5" />}
              label="Calm Corner"
              tone="neel"
              onClick={openCalm}
            />
          ) : null}
        </div>
      ) : null}

      <div className="mt-auto border-t border-line/70 p-3">
        <Link
          to="/family"
          className="flex items-center justify-center gap-3 rounded-2xl p-2 hover:bg-card lg:justify-start lg:px-3"
          title={account?.email}
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-neel text-sm font-semibold text-on-neel">
            {(profile?.displayName ?? 'P').slice(0, 1).toUpperCase()}
          </span>
          <span className="hidden min-w-0 lg:block">
            <span className="block truncate text-sm font-semibold">{profile?.displayName}</span>
            <span className="block truncate text-xs text-ink-3">{account?.email}</span>
          </span>
        </Link>
      </div>
    </aside>
  );
}

function SidebarChildren() {
  const { children: kids, activeChildId, setActiveChildId, plays, today } = useFamily();
  return (
    <ul className="space-y-1">
      {kids.map((k) => {
        const s = journeyState(
          plays.filter((p) => p.childId === k.id),
          today,
        );
        const active = k.id === activeChildId;
        return (
          <li key={k.id}>
            <button
              type="button"
              onClick={() => setActiveChildId(k.id)}
              aria-pressed={active}
              className={cx(
                'flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition',
                active ? 'bg-card shadow-card ring-1 ring-neel/30' : 'hover:bg-card',
              )}
            >
              <ChildAvatar child={k} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{k.nickname}</span>
                <span className="block truncate text-xs text-ink-3">
                  {s.complete
                    ? '20 days done 🎉'
                    : s.playedToday
                      ? 'Played today ✓'
                      : `Day ${s.nextDay} ready · ${getBand(k.band).band.name}`}
                </span>
              </span>
              <span className="text-[11px] font-semibold text-ink-3 tabular-nums">{s.done}/20</span>
            </button>
          </li>
        );
      })}
      <li>
        <Link
          to="/family"
          className="flex items-center gap-3 rounded-2xl px-3 py-2 text-sm font-semibold text-ink-3 hover:bg-card hover:text-ink"
        >
          <span className="grid size-8 place-items-center rounded-full border border-dashed border-line">
            <Plus className="size-4" />
          </span>
          Add a child
        </Link>
      </li>
    </ul>
  );
}

function SideAction({
  icon,
  label,
  tone,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  tone: 'terra' | 'neel';
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      className="flex w-full flex-col items-center gap-1 rounded-2xl px-2 py-2.5 text-[11px] font-semibold text-ink-2 transition hover:bg-card lg:flex-row lg:gap-3 lg:px-4 lg:text-[15px]"
    >
      <span
        className={cx(
          'grid size-8 shrink-0 place-items-center rounded-xl',
          tone === 'terra' ? 'bg-terra-soft text-terra' : 'bg-neel-soft text-neel',
        )}
      >
        {icon}
      </span>
      <span className="text-center lg:text-left">{label}</span>
    </button>
  );
}
