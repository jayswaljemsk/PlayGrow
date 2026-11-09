import './styles.css';
// Listen for the browser's one-time install prompt from the very first load.
import './lib/install';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type React from 'react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { FullPageSpinner } from './app/chrome';
import { FamilyProvider } from './app/family';
import { Logo } from './components/ui';
import { store } from './data';
import { ErrorPage } from './features/ErrorPage';
import { Landing } from './features/Landing';
import { installAndroidBack, listenForBack } from './lib/androidBack';
import { playOneAtATime } from './lib/oneAudio';

// The landing page loads alone; the app screens (and all game content) load
// on demand so a first visit on a slow connection stays fast.
const lazy = (load: () => Promise<{ Component: React.ComponentType }>) => async () => load();
const app = {
  privacy: lazy(() => import('./features/Privacy').then((m) => ({ Component: m.Privacy }))),
  auth: lazy(() => import('./features/Auth').then((m) => ({ Component: m.Auth }))),
  welcome: lazy(() => import('./features/Onboarding').then((m) => ({ Component: m.Onboarding }))),
  admin: lazy(() => import('./features/admin/AdminApp').then((m) => ({ Component: m.AdminApp }))),
  adminOverview: lazy(() => import('./features/admin/Overview').then((m) => ({ Component: m.Overview }))),
  adminFamilies: lazy(() => import('./features/admin/Families').then((m) => ({ Component: m.Families }))),
  adminRound: lazy(() => import('./features/admin/Round').then((m) => ({ Component: m.Round }))),
  adminContent: lazy(() => import('./features/admin/Content').then((m) => ({ Component: m.Content }))),
  adminTools: lazy(() => import('./features/admin/Tools').then((m) => ({ Component: m.Tools }))),
  adminActivity: lazy(() => import('./features/admin/Activity').then((m) => ({ Component: m.Activity }))),
  shell: lazy(() => import('./app/Shell').then((m) => ({ Component: m.AppShell }))),
  today: lazy(() => import('./features/Today').then((m) => ({ Component: m.Today }))),
  journey: lazy(() => import('./features/Journey').then((m) => ({ Component: m.Journey }))),
  moments: lazy(() => import('./features/Moments').then((m) => ({ Component: m.Moments }))),
  family: lazy(() => import('./features/Family').then((m) => ({ Component: m.Family }))),
  play: lazy(() => import('./features/Play').then((m) => ({ Component: m.Play }))),
  survey: lazy(() => import('./features/Survey').then((m) => ({ Component: m.SurveyPage }))),
  reset: lazy(() => import('./features/ResetPassword').then((m) => ({ Component: m.ResetPassword }))),
};

// On a touch screen, a long press shouldn't open the browser's menu over the app.
// Typing fields keep theirs, so parents can still paste.
window.addEventListener('contextmenu', (e) => {
  if (!window.matchMedia('(hover: none) and (pointer: coarse)').matches) return;
  if (
    e.target instanceof Element &&
    e.target.closest('input, textarea, [contenteditable="true"], .select-text')
  ) {
    return;
  }
  e.preventDefault();
});

const queryClient = new QueryClient({
  defaultOptions: {
    // Refetching on focus would reset half-filled feedback after sharing to WhatsApp.
    // 'always': the offline layer answers from this device, so never pause on no signal.
    queries: { refetchOnWindowFocus: false, retry: 1, staleTime: 30_000, networkMode: 'always' },
    mutations: { networkMode: 'always' },
  },
});

// Phone Back works like an Android app (androidBack.ts). It must listen before the router does.
listenForBack();
playOneAtATime();

const router = createBrowserRouter([
  {
    // Shown while a lazy screen loads on first visit.
    HydrateFallback: FullPageSpinner,
    errorElement: <ErrorPage />,
    children: [
      { path: '/', element: <Landing /> },
      { path: '/privacy', lazy: app.privacy },
      { path: '/auth', lazy: app.auth },
      { path: '/reset-password', lazy: app.reset },
      { path: '/welcome', lazy: app.welcome },
      {
        path: '/admin',
        lazy: app.admin,
        children: [
          { index: true, lazy: app.adminOverview },
          { path: 'families', lazy: app.adminFamilies },
          { path: 'round', lazy: app.adminRound },
          { path: 'content', lazy: app.adminContent },
          { path: 'tools', lazy: app.adminTools },
          { path: 'activity', lazy: app.adminActivity },
        ],
      },
      {
        lazy: app.shell,
        children: [
          { path: '/today', lazy: app.today },
          { path: '/journey', lazy: app.journey },
          { path: '/moments', lazy: app.moments },
          { path: '/family', lazy: app.family },
          { path: '/family/:section', lazy: app.family },
          { path: '/play/:childId/:day', lazy: app.play },
          { path: '/survey/:kind', lazy: app.survey },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);

installAndroidBack(router);

// A new page opens at its top. Back and Forward keep the browser's own scroll position,
// and a link to a section of a page still goes to that section.
let lastPage = router.state.location.pathname;
router.subscribe((state) => {
  if (state.navigation.state !== 'idle') return;
  const page = state.location.pathname;
  if (page === lastPage) return;
  lastPage = page;
  if (state.historyAction === 'PUSH' && !state.location.hash) {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
});

function SetupError() {
  return (
    <div className="mx-auto max-w-md px-5 py-16">
      <Logo />
      <h1 className="mt-8 text-3xl font-semibold">PlayGrow isn’t configured</h1>
      <p className="mt-3 text-ink-2">
        Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>, or run with{' '}
        <code>VITE_DEMO_MODE=true</code>. See the README.
      </p>
    </div>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
createRoot(root).render(
  <StrictMode>
    {store ? (
      <QueryClientProvider client={queryClient}>
        <FamilyProvider>
          <RouterProvider router={router} />
        </FamilyProvider>
      </QueryClientProvider>
    ) : (
      <SetupError />
    )}
  </StrictMode>,
);

// Offline support in production only, so development never serves stale code.
// The service worker saves every screen when it installs (see scripts/sw-precache.ts).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    // With no signal this fails, and the app carries on. It tries again on the next visit.
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
