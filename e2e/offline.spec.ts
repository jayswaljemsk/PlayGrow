import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, freezeDate, openTodaysGame, saveTheGame, test } from './helpers';
import { CLIENT_DIR, SILENT_MP3, startSite } from './site';

// These tests stop a real server. Browser "offline" emulation isn't enough: it
// blocks the page but not the service worker, so it passes even when nothing was saved.

/** Waits until the service worker has installed, saved its files and taken control. */
async function waitForOfflineReady(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (navigator.serviceWorker.controller) return;
    await new Promise((resolve) => {
      navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true });
    });
  });
}

const savedFiles = (page: Page) =>
  page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) {
      for (const req of await (await caches.open(name)).keys()) urls.push(new URL(req.url).pathname);
    }
    return urls;
  });

test.beforeEach(async ({ page }) => {
  await freezeDate(page);
});

test('one visit saves every screen, even ones never opened', async ({ page }) => {
  const site = await startSite();
  await page.goto(site.url);
  await waitForOfflineReady(page);

  const saved = await savedFiles(page);
  const scripts = readdirSync(join(CLIENT_DIR, 'assets')).filter((f) => f.endsWith('.js'));
  expect(scripts.filter((f) => !saved.includes(`/assets/${f}`))).toEqual([]);

  await site.stop();

  await page.goto(site.url);
  await expect(page.getByRole('heading', { name: /One small game a day/ })).toBeVisible();
  // The sign-in screen was never opened online.
  await page.goto(`${site.url}/auth`);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.goto(`${site.url}/privacy`);
  await expect(page.locator('h1').first()).toBeVisible();
});

test('a parent can use the whole app with no signal', async ({ page }) => {
  const site = await startSite();
  await page.goto(`${site.url}/auth?mode=signup`);
  await waitForOfflineReady(page);
  // The helpers use relative URLs, so give this page's site as their base.
  await page.getByRole('button', { name: 'Sign up with email' }).click();
  await page.getByLabel('Your name').fill('Priya');
  await page.getByLabel('Email').fill('parent@example.test');
  await page.getByLabel('Password', { exact: true }).fill('a short test sentence');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByText('I am 18 or older.').click();
  await page.getByText('I am the parent or legal guardian').click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('nickname').fill('Chiku');
  await page.getByLabel('Birth month').selectOption({ label: 'Mar' });
  await page.getByLabel('Birth year').selectOption({ label: '2023' });
  await page.getByRole('button', { name: 'Add child' }).click();
  await page.getByRole('button', { name: 'Start Day 1' }).click();
  await expect(page).toHaveURL(/\/today$/);

  await site.stop();

  await page.goto(`${site.url}/journey`);
  await expect(page.getByRole('heading', { name: /Chiku’s 20 days/ })).toBeVisible();
  await page.goto(`${site.url}/moments`);
  await expect(page.getByRole('heading', { name: /Moments with Chiku/ })).toBeVisible();
  await page.goto(`${site.url}/family`);
  await expect(page.getByRole('heading', { name: 'Your family' })).toBeVisible();

  await page.goto(`${site.url}/today`);
  await openTodaysGame(page);
  await expect(page.getByRole('heading', { name: 'How to play' })).toBeVisible();
  await saveTheGame(page);
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await expect(page.getByText('Played today. Shabash!')).toBeVisible();
});

test('a voice note played once replays with no signal', async ({ page }) => {
  const site = await startSite({ audio: true });
  await page.goto(`${site.url}/auth?mode=signup`);
  await waitForOfflineReady(page);
  await page.goto(`${site.url}/auth?mode=signup`);
  await page.getByRole('button', { name: 'Sign up with email' }).click();
  await page.getByLabel('Your name').fill('Priya');
  await page.getByLabel('Email').fill('parent@example.test');
  await page.getByLabel('Password', { exact: true }).fill('a short test sentence');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByText('I am 18 or older.').click();
  await page.getByText('I am the parent or legal guardian').click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('nickname').fill('Chiku');
  await page.getByLabel('Birth month').selectOption({ label: 'Mar' });
  await page.getByLabel('Birth year').selectOption({ label: '2023' });
  await page.getByRole('button', { name: 'Add child' }).click();
  await page.getByRole('button', { name: 'Start Day 1' }).click();
  await openTodaysGame(page);
  const gameUrl = page.url();

  await page.getByRole('button', { name: 'Play voice note' }).click();
  const src = await page.locator('audio').getAttribute('src');
  if (!src) throw new Error('No audio element');
  await expect
    .poll(() =>
      page.evaluate(
        (u) =>
          caches
            .open('playgrow-audio-v1')
            .then((c) => c.match(u))
            .then(Boolean),
        src,
      ),
    )
    .toBe(true);

  await site.stop();
  await page.goto(gameUrl);

  // Still offered as a recording, not "coming soon".
  await expect(page.getByRole('button', { name: 'Play voice note' })).toBeVisible();

  const whole = await page.evaluate(async (u) => {
    const r = await fetch(u);
    return { status: r.status, size: (await r.arrayBuffer()).byteLength };
  }, src);
  expect(whole).toEqual({ status: 200, size: SILENT_MP3.length });

  // Media players ask for byte ranges, and the saved copy must answer them.
  const part = await page.evaluate(async (u) => {
    const r = await fetch(u, { headers: { Range: 'bytes=10-19' } });
    return {
      status: r.status,
      range: r.headers.get('content-range'),
      size: (await r.arrayBuffer()).byteLength,
    };
  }, src);
  expect(part).toEqual({ status: 206, range: `bytes 10-19/${SILENT_MP3.length}`, size: 10 });
});

test('a chosen theme still applies with no signal', async ({ page }) => {
  const site = await startSite();
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(site.url);
  await waitForOfflineReady(page);
  expect(await savedFiles(page)).toContain('/theme.js');
  await page.evaluate(() => localStorage.setItem('playgrow-theme', 'dark'));

  await site.stop();

  await page.goto(site.url);
  await expect(page.getByRole('heading', { name: /One small game a day/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
});

test('a server error does not break or replace the saved app', async ({ page }) => {
  const site = await startSite();
  await page.goto(site.url);
  await waitForOfflineReady(page);

  site.pages = 'error';
  await page.goto(`${site.url}/auth`);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();

  await site.stop();
  await page.goto(site.url);
  await expect(page.getByRole('heading', { name: /One small game a day/ })).toBeVisible();
});

test('a hanging connection falls back to the saved app within seconds', async ({ page }) => {
  const site = await startSite();
  await page.goto(site.url);
  await waitForOfflineReady(page);

  site.pages = 'hang';
  const started = Date.now();
  await page.goto(`${site.url}/auth`);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  expect(Date.now() - started).toBeLessThan(6000);
  await site.stop();
});
