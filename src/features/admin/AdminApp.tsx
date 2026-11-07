import { useQuery } from '@tanstack/react-query';
import { Activity, ArrowLeft, LayoutDashboard, MessageCircle, Users, Wrench } from 'lucide-react';
import { useEffect } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router';
import { DemoBanner, FullPageSpinner } from '../../app/chrome';
import { useFamily } from '../../app/family';
import { cx, Logo } from '../../components/ui';

const TABS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/families', label: 'Families', icon: Users },
  { to: '/admin/round', label: 'Today’s round', short: 'Round', icon: MessageCircle },
  { to: '/admin/tools', label: 'Tools', icon: Wrench },
  { to: '/admin/activity', label: 'Activity', icon: Activity },
];

function NotAllowed() {
  return (
    <div className="mx-auto max-w-md px-5 py-16">
      <Logo />
      <h1 className="mt-8 text-3xl font-semibold">This page is for the PlayGrow team</h1>
      <p className="mt-3 text-ink-2">If you’re a parent, your family’s games are waiting in the app.</p>
      <Link to="/today" className="mt-5 inline-block font-semibold text-neel underline">
        Go to today’s game
      </Link>
    </div>
  );
}

/** Founders only: the database refuses everyone else, so this gate is about being polite. */
export function AdminApp() {
  const { store, account, accountLoading } = useFamily();
  const { pathname } = useLocation();
  const admin = useQuery({
    queryKey: ['is-admin', account?.id],
    queryFn: () => store.isAdmin(),
    enabled: Boolean(account),
    staleTime: Number.POSITIVE_INFINITY,
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: must re-run whenever the page changes
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  if (accountLoading || (account && admin.isPending)) return <FullPageSpinner />;
  if (!account) return <Navigate to="/auth" replace />;
  if (!admin.data) return <NotAllowed />;

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line/70 bg-paper-2/50 p-3 md:flex">
        <div className="px-3 py-4">
          <Logo />
          <p className="mt-2 text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase">Founder portal</p>
        </div>
        <nav aria-label="Founder portal" className="mt-2">
          <ul className="space-y-1">
            {TABS.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    cx(
                      'flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition',
                      isActive ? 'bg-neel text-on-neel shadow-lift' : 'text-ink-2 hover:bg-card',
                    )
                  }
                >
                  <Icon className="size-4.5 shrink-0" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-auto border-t border-line/70 pt-3">
          <p className="truncate px-3 pb-2 text-xs text-ink-3" title={account.email}>
            {account.email}
          </p>
          <Link
            to="/welcome?as=parent"
            className="flex items-center gap-2 rounded-2xl px-3 py-2 text-sm font-semibold text-ink-2 hover:bg-card"
          >
            <ArrowLeft className="size-4" /> Parent app
          </Link>
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <DemoBanner />
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line/50 bg-paper/85 px-5 py-3 backdrop-blur-md md:hidden">
          <Logo />
          <Link to="/welcome?as=parent" className="tap text-sm font-semibold text-ink-2">
            Parent app
          </Link>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-5 pt-6 pb-28 md:px-8 md:pb-12">
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Founder portal"
        className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-line/70 bg-paper/90 backdrop-blur-md md:hidden"
      >
        <ul className="grid grid-cols-5 px-1 pt-2">
          {TABS.map(({ to, label, short, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cx(
                    'flex flex-col items-center gap-1 rounded-2xl py-1.5 text-[11px] font-semibold transition',
                    isActive ? 'text-neel' : 'text-ink-3',
                  )
                }
              >
                <Icon className="size-5" />
                {short ?? label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export function PortalHeader({
  title,
  children,
  action,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-3xl font-semibold">{title}</h1>
        {children ? <p className="mt-1 max-w-2xl text-ink-2">{children}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
