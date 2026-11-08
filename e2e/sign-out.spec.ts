import type { Page } from '@playwright/test';
import { expect, setUpFamily, test } from './helpers';

/** Remembers every address the app moves to, across the reload at the end of signing out. */
const RECORD_ADDRESSES = () => {
  const remember = () => {
    const seen = JSON.parse(sessionStorage.getItem('test-addresses') ?? '[]') as string[];
    sessionStorage.setItem('test-addresses', JSON.stringify([...seen, location.pathname]));
  };
  for (const method of ['pushState', 'replaceState'] as const) {
    const original = history[method].bind(history);
    history[method] = (...args: Parameters<History['pushState']>) => {
      original(...args);
      remember();
    };
  }
};

async function openFamilyAndRecord(page: Page) {
  await setUpFamily(page);
  await page.addInitScript(RECORD_ADDRESSES);
  await page.goto('/family/account');
  await page.evaluate(() => sessionStorage.removeItem('test-addresses'));
}

async function expectStraightToHome(page: Page) {
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: /One small game a day/ })).toBeVisible();
  const seen = await page.evaluate(() => sessionStorage.getItem('test-addresses') ?? '[]');
  expect(JSON.parse(seen)).not.toContain('/auth');
}

test('signing out goes straight to the home page, without passing through sign-in', async ({ page }) => {
  await openFamilyAndRecord(page);
  await page.getByRole('button', { name: /Sign out/ }).click();
  await expectStraightToHome(page);
});

test('deleting the account goes straight to the home page too', async ({ page }) => {
  await openFamilyAndRecord(page);
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await page.getByLabel('Type DELETE to confirm').fill('delete');
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await expectStraightToHome(page);
});
