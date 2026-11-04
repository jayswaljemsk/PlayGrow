import { BookHeart, Map as MapIcon, Sun, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { Navigate, NavLink, Outlet, useLocation } from 'react-router';
import { ChildSwitcher } from '../components/ChildSwitcher';
import { cx, Logo, Spinner } from '../components/ui';
import { useFamily } from './family';

export function FullPageSpinner() {
  return (
    <div className="grid min-h-dvh place-items-center text-neel">
      <Spinner className="size-7" />
    </div>
  );
}

export function DemoBanner() {
  const { store } = useFamily();
  if (store.mode !== 'demo') return null;
  return (
    <div className="bg-haldi-soft px-4 py-1.5 text-center text-xs font-medium text-ink-2">
      Demo mode: everything stays in this browser. Nothing is sent anywhere.
    </div>
  );
}

/** Gate: signed in → consented → at least one child. Otherwise route to the right step. */
export function RequireFamily({ children }: { children: ReactNode }) {
  const { account, accountLoading, loading, consented, children: kids, profile } = useFamily();
  const location = useLocation();
  if (accountLoading || (account && loading)) return <FullPageSpinner />;
  if (!account) return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  if (!consented || kids.length === 0 || !profile) return <Navigate to="/welcome" replace />;
  return <>{children}</>;
}

const TABS = [
  { to: '/today', label: 'Today', icon: Sun },
  { to: '/journey', label: 'Journey', icon: MapIcon },
  { to: '/moments', label: 'Moments', icon: BookHeart },
  { to: '/family', label: 'Family', icon: Users },
];

export function AppShell() {
  return (
    <RequireFamily>
      <div className="flex min-h-dvh flex-col">
        <DemoBanner />
        <header className="mx-auto flex w-full max-w-xl items-center justify-between px-5 pt-4 pb-2">
          <Logo />
          <ChildSwitcher />
        </header>
        <main className="mx-auto w-full max-w-xl flex-1 px-5 pt-2 pb-28">
          <Outlet />
        </main>
        <nav
          aria-label="Main"
          className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-line/70 bg-paper/90 backdrop-blur-md"
        >
          <ul className="mx-auto grid max-w-xl grid-cols-4 px-2 pt-2">
            {TABS.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  className={({ isActive }) =>
                    cx(
                      'flex flex-col items-center gap-1 rounded-2xl py-1.5 text-[11px] font-semibold transition',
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
      </div>
    </RequireFamily>
  );
}
