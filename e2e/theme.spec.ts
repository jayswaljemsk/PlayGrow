import type { Page } from '@playwright/test';
import { expect, freezeDate, setUpFamily, test } from './helpers';

const LIGHT = 'rgb(250, 245, 236)';
const DARK = 'rgb(20, 23, 28)';

const background = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const choose = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

test.beforeEach(async ({ page }) => {
  await freezeDate(page);
});

test('System default is the starting point and follows the device live', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await setUpFamily(page);
  await page.goto('/family');
  await expect(page.getByRole('button', { name: 'System default', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(await background(page)).toBe(LIGHT);

  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => background(page)).toBe(DARK);
});

test('Dark overrides a light device, at once and after reloading', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await setUpFamily(page);
  await page.goto('/family');

  await choose(page, 'Dark');
  await expect.poll(() => background(page)).toBe(DARK);
  await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute('content', '#14171c');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your family' })).toBeVisible();
  expect(await background(page)).toBe(DARK);
  await expect(page.getByRole('button', { name: 'Dark', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.goto('/today');
  expect(await background(page)).toBe(DARK);
});

test('Light overrides a dark device', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await setUpFamily(page);
  await page.goto('/family');
  expect(await background(page)).toBe(DARK);

  await choose(page, 'Light');
  await expect.poll(() => background(page)).toBe(LIGHT);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your family' })).toBeVisible();
  expect(await background(page)).toBe(LIGHT);
});

test('going back to System default follows the device again', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await setUpFamily(page);
  await page.goto('/family');
  await choose(page, 'Dark');
  await expect.poll(() => background(page)).toBe(DARK);

  await choose(page, 'System default');
  await expect.poll(() => background(page)).toBe(LIGHT);
  const metas = page.locator('meta[name="theme-color"]');
  await expect(metas.nth(0)).toHaveAttribute('content', '#faf5ec');
  await expect(metas.nth(1)).toHaveAttribute('content', '#14171c');

  await page.reload();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => background(page)).toBe(DARK);
});

test('a saved choice applies before the app has loaded, so nothing flashes', async ({ page, context }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await context.addInitScript(() => localStorage.setItem('playgrow-theme', 'dark'));

  // Hold the app's main script back: only the early script can have set the theme.
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/\/assets\/index-.*\.js$/, async (route) => {
    await held;
    await route.continue();
  });

  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.getByRole('img', { name: 'PlayGrow is loading' })).toBeVisible();
  await expect.poll(() => background(page)).toBe(DARK);

  release();
  await expect(page.getByRole('heading', { name: /One small game a day/ })).toBeVisible();
  expect(await background(page)).toBe(DARK);
});

test('signing out keeps the choice, because it belongs to the device', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await setUpFamily(page);
  await page.goto('/family');
  await choose(page, 'Dark');

  await page.goto('/family/account');
  await page.getByRole('button', { name: /Sign out/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: /One small game a day/ })).toBeVisible();
  expect(await background(page)).toBe(DARK);
});
