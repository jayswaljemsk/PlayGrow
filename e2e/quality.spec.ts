import { gzipSync } from 'node:zlib';
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import {
  addChild,
  beFounder,
  createAccount,
  DAY_TWO,
  expect,
  freezeDate,
  giveConsent,
  openTodaysGame,
  saveTheGame,
  setUpFamily,
  test,
} from './helpers';

const SIGNED_OUT = [
  '/',
  '/auth',
  '/auth?mode=signup',
  '/auth?link=expired',
  '/auth?google=cancelled',
  '/auth?google=failed',
  '/privacy',
];
const SIGNED_IN = [
  '/today',
  '/journey',
  '/moments',
  '/family',
  '/family/children',
  '/family/details',
  '/family/privacy',
  '/family/help',
  '/family/account',
];

const settled = (page: Page) =>
  // Let entrance animations finish, so colour checks see the final colours. The two
  // frames come first: an animation only exists once the new content has been painted.
  page.evaluate(async () => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {})));
  });

/** Soft checks: one run reports every problem on every screen, not just the first. */
async function expectAccessible(page: Page, name: string) {
  await settled(page);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  const summary = violations.flatMap((v) =>
    v.nodes.map((n) => {
      const d = n.any[0]?.data as { fgColor?: string; bgColor?: string; contrastRatio?: number } | null;
      const colours = d?.contrastRatio ? ` ${d.fgColor} on ${d.bgColor} = ${d.contrastRatio}` : '';
      return `${name}: ${v.id}${colours} :: ${n.html.slice(0, 100)}`;
    }),
  );
  expect.soft(summary).toEqual([]);
}

async function expectNoSidewaysScroll(page: Page, name: string) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect.soft(overflow, `${name} scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(0);
}

async function checkPage(page: Page, path: string, name = path) {
  await page.goto(path);
  await expect(page.locator('h1').first()).toBeVisible();
  await expectNoSidewaysScroll(page, name);
  await expectAccessible(page, name);
}

// These walk many screens, each with a full accessibility scan.
test.describe.configure({ timeout: 120_000 });

test.beforeEach(async ({ page }) => {
  await freezeDate(page);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme });
    });

    test('signed-out pages are accessible and fit', async ({ page }) => {
      for (const path of SIGNED_OUT) await checkPage(page, path);
    });

    test('a new family: every screen is accessible and fits', async ({ page }) => {
      await createAccount(page);
      await expectAccessible(page, 'consent step');
      await giveConsent(page, { research: true });
      await expectAccessible(page, 'add child step');
      await addChild(page, 'Chiku');
      await expectAccessible(page, 'children added');
      await page.getByRole('button', { name: 'Start Day 1' }).click();
      await expect(page).toHaveURL(/\/today$/);

      for (const path of SIGNED_IN) await checkPage(page, path);

      await page.goto('/survey/baseline');
      // The page loads on demand, so wait for it before scanning.
      await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
      await expectAccessible(page, 'survey intro');
      await page.getByRole('button', { name: 'Start' }).click();
      await expectAccessible(page, 'survey question');

      await page.goto('/today');
      await page.getByRole('button', { name: 'Not today' }).click();
      await expectAccessible(page, 'not today sheet');
      await page.keyboard.press('Escape');

      // Phones and tablets switch children from the header; desktop lists them in the sidebar.
      const switcher = page.getByRole('button', { name: /Playing with/ });
      if (await switcher.isVisible()) {
        await switcher.click();
        await expectAccessible(page, 'child switcher');
        await page.keyboard.press('Escape');
      }

      await page.goto('/family/account');
      await page.getByRole('button', { name: 'Delete my account' }).click();
      await expectAccessible(page, 'delete sheet');
      await page.keyboard.press('Escape');

      await page.getByRole('button', { name: /Change password/ }).click();
      await expect(page.getByRole('heading', { name: 'Change your password' })).toBeVisible();
      await expectAccessible(page, 'change password sheet');
    });

    test('after playing: every screen is accessible and fits', async ({ page }) => {
      await setUpFamily(page);
      const childId = await openTodaysGame(page);
      await checkPage(page, `/play/${childId}/1`, 'game page');

      await saveTheGame(page);
      await expectAccessible(page, 'feedback sheet');
      await page.getByRole('button', { name: 'Too hard' }).click();
      await page.getByLabel(/Moment Note/).fill('She laughed the whole time');
      await page.getByRole('button', { name: 'Save' }).click();
      await expectAccessible(page, 'thank-you sheet');
      await page.getByRole('button', { name: 'See you tomorrow' }).click();
      await expect(page).toHaveURL(/\/today$/);

      for (const path of SIGNED_IN) await checkPage(page, path, `${path} after playing`);
      await beFounder(page);
      for (const path of [
        '/admin',
        '/admin/families',
        '/admin/round',
        '/admin/content',
        '/admin/tools',
        '/admin/activity',
      ]) {
        await checkPage(page, path, path);
      }

      await freezeDate(page, DAY_TWO);
      await checkPage(page, '/today', 'next morning');
      await checkPage(page, `/play/${childId}/2`, 'game with level hint');
      await page
        .getByRole('button', { name: /Step-by-step/ })
        .first()
        .click();
      await expectAccessible(page, 'step-by-step player');
    });
  });
}

test('very long names and emails do not break the smallest phones', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Phone layout only');
  await page.setViewportSize({ width: 320, height: 568 });
  for (const path of SIGNED_OUT) {
    await page.goto(path);
    await expectNoSidewaysScroll(page, `${path} at 320px`);
  }

  const parent = 'W'.repeat(60);
  await createAccount(
    page,
    parent,
    `${'long.parent.address'.repeat(3)}@a-very-long-domain-name.example.test`,
  );
  await expectNoSidewaysScroll(page, 'consent at 320px');
  await giveConsent(page);
  await addChild(page, 'W'.repeat(30));
  await expectNoSidewaysScroll(page, 'children added at 320px');
  await page.getByRole('button', { name: 'Start Day 1' }).click();
  await expect(page).toHaveURL(/\/today$/);

  for (const path of SIGNED_IN) {
    await page.goto(path);
    await expect(page.locator('h1').first()).toBeVisible();
    await expectNoSidewaysScroll(page, `${path} at 320px`);
  }
  await page.goto('/today');
  const childId = await openTodaysGame(page);
  await expectNoSidewaysScroll(page, 'game page at 320px');
  await page.goto(`/play/${childId}/1`);
  await saveTheGame(page);
  await expectNoSidewaysScroll(page, 'feedback at 320px');
});

test('pages send the security headers', async ({ page }) => {
  const response = await page.goto('/');
  const headers = response?.headers() ?? {};
  expect(headers['content-security-policy']).toContain("default-src 'self'");
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['x-content-type-options']).toBe('nosniff');
});

test('the first visit stays small on a weak signal', async ({ page, baseURL }) => {
  const scripts: string[] = [];
  page.on('request', (r) => {
    if (r.url().endsWith('.js') && !r.serviceWorker()) scripts.push(new URL(r.url()).pathname);
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /One small game a day/ })).toBeVisible();

  // Game content and signed-in screens load only after the landing page.
  expect(scripts.filter((path) => /\/(content|Today|Play|Shell)-/.test(path))).toEqual([]);

  let compressed = 0;
  for (const path of scripts) {
    const body = await (await fetch(`${baseURL}${path}`)).arrayBuffer();
    compressed += gzipSync(new Uint8Array(body)).byteLength;
  }
  // Mostly React and Supabase sign-in. Raise this only on purpose: every KB costs parents on slow networks.
  expect(compressed / 1024).toBeLessThan(190);
});
