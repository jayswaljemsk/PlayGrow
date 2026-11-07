import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, setUpFamily, test } from './helpers';
import { CLIENT_DIR } from './site';

const shareButton = (page: Page) => page.getByRole('button', { name: 'Share with a friend' });

/** A phone's share sheet that finishes the way a test asks, and remembers what it was given. */
async function fakePhoneSheet(page: Page, outcome: 'shared' | 'cancelled' | 'failed') {
  await page.addInitScript((how) => {
    const w = window as unknown as { shared: ShareData[] };
    w.shared = [];
    navigator.share = async (data) => {
      w.shared.push(data ?? {});
      if (how === 'cancelled') throw new DOMException('Share canceled', 'AbortError');
      if (how === 'failed') throw new DOMException('Not allowed', 'NotAllowedError');
    };
    window.matchMedia = ((query: string) => ({
      matches: query.includes('coarse'),
      media: query,
      addEventListener() {},
      removeEventListener() {},
    })) as unknown as typeof window.matchMedia;
  }, outcome);
}
const sharedData = (page: Page) => page.evaluate(() => (window as unknown as { shared: ShareData[] }).shared);

test.describe('sharing from a phone', () => {
  test('opens the phone’s own sheet with the words and the link', async ({ page, baseURL }) => {
    await fakePhoneSheet(page, 'shared');
    await page.goto('/');
    await shareButton(page).click();
    await expect.poll(() => sharedData(page)).toHaveLength(1);
    const [data] = await sharedData(page);
    expect(data?.url).toBe(`${baseURL}/`);
    expect(data?.text).toContain('one small, screen-free game a day');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('backing out does nothing more', async ({ page }) => {
    await fakePhoneSheet(page, 'cancelled');
    await page.goto('/');
    await shareButton(page).click();
    await expect.poll(() => sharedData(page)).toHaveLength(1);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('if the phone’s sheet fails, our options appear instead', async ({ page }) => {
    await fakePhoneSheet(page, 'failed');
    await page.goto('/');
    await shareButton(page).click();
    await expect(page.getByRole('heading', { name: 'Share PlayGrow' })).toBeVisible();
  });
});

test.describe('sharing from a computer', () => {
  async function openSheet(page: Page) {
    await page.addInitScript(() => {
      window.matchMedia = ((query: string) => ({
        matches: false,
        media: query,
        addEventListener() {},
        removeEventListener() {},
      })) as unknown as typeof window.matchMedia;
    });
    await page.goto('/');
    await shareButton(page).click();
    return page.getByRole('dialog');
  }

  test('offers the link and every route', async ({ page, baseURL }) => {
    const sheet = await openSheet(page);
    await expect(sheet.getByLabel('Link to PlayGrow')).toHaveValue(`${baseURL}/`);
    for (const name of ['WhatsApp', 'Facebook', 'X', 'Telegram', 'Email']) {
      await expect(sheet.getByRole('link', { name, exact: true })).toBeVisible();
    }
    await expect(sheet.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
      'href',
      /^https:\/\/wa\.me\/\?text=/,
    );
    await expect(sheet).toContainText('For Instagram');
  });

  test('copies the link', async ({ page, context, baseURL }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const sheet = await openSheet(page);
    await sheet.getByRole('button', { name: 'Copy link' }).click();
    await expect(sheet.getByRole('button', { name: 'Copied' })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${baseURL}/`);
  });

  test('says so if copying fails', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: () => Promise.reject(new Error('blocked')) },
      });
    });
    const sheet = await openSheet(page);
    await sheet.getByRole('button', { name: 'Copy link' }).click();
    await expect(sheet.getByText('Couldn’t copy automatically.')).toBeVisible();
  });
});

test('parents can share from Family settings', async ({ page }) => {
  await fakePhoneSheet(page, 'failed');
  await setUpFamily(page);
  await page.goto('/family');
  await page.getByRole('button', { name: /Share PlayGrow/ }).click();
  await expect(page.getByRole('heading', { name: 'Share PlayGrow' })).toBeVisible();
});

test('backing out of sharing a game doesn’t open WhatsApp', async ({ page, context }) => {
  await fakePhoneSheet(page, 'cancelled');
  await setUpFamily(page);
  await page.getByRole('link', { name: 'Let’s play' }).click();
  await expect(page).toHaveURL(/\/play\//);
  const opened: string[] = [];
  context.on('page', (p) => opened.push(p.url()));
  await page.getByRole('button', { name: /Share/ }).first().click();
  await expect.poll(() => sharedData(page)).toHaveLength(1);
  await page.waitForTimeout(300);
  expect(opened).toEqual([]);
});

test('a shared link shows a proper preview card', async ({ page, request, baseURL }) => {
  await page.goto('/');
  const meta = (property: string) => page.locator(`meta[property="${property}"]`);
  await expect(meta('og:title')).toHaveAttribute('content', /One small game a day/);
  await expect(meta('og:description')).toHaveAttribute('content', /screen-free play/);
  const image = await meta('og:image').getAttribute('content');
  expect(image).toMatch(/^https:\/\/.+\/share-card\.png$/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');

  // The same picture, served from this build, at the size the tags promise.
  const response = await request.get(`${baseURL}/share-card.png`);
  expect(response.status()).toBe(200);
  const file = readFileSync(join(CLIENT_DIR, 'share-card.png'));
  expect(file.readUInt32BE(16)).toBe(1200);
  expect(file.readUInt32BE(20)).toBe(630);
  // WhatsApp skips large preview images.
  expect(file.byteLength).toBeLessThan(600_000);
});
