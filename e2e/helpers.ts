import { test as base, expect, type Page } from '@playwright/test';
import { type Site, startSite } from './site';

/** 10 Nov 2026, 9 am in India. Fixed so ages and "today" never change between runs. */
export const DAY_ONE = '2026-11-10T09:00:00+05:30';
export const DAY_TWO = '2026-11-11T09:00:00+05:30';

type Fixtures = { failOnBrowserErrors: undefined };
type WorkerFixtures = { site: Site };

export const test = base.extend<Fixtures, WorkerFixtures>({
  site: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright requires a destructuring pattern here
    async ({}, use) => {
      const site = await startSite();
      await use(site);
      await site.stop();
    },
    { scope: 'worker' },
  ],
  baseURL: async ({ site }, use) => {
    await use(site.url);
  },
  // Every test also fails on a crash or a blocked file, wherever they happen.
  failOnBrowserErrors: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (e) => problems.push(`Page error: ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error' && m.text().includes('Content Security Policy')) problems.push(m.text());
      });
      await use(undefined);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Fixes the date before the first page load. */
export async function freezeDate(page: Page, when = DAY_ONE) {
  await page.clock.setFixedTime(new Date(when));
}

export async function createAccount(page: Page, name = 'Priya', email = 'parent@example.test') {
  await page.goto('/auth?mode=signup');
  await page.getByRole('button', { name: 'Sign up with email' }).click();
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('a short test sentence');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: `Namaste, ${name}!` })).toBeVisible();
}

export async function giveConsent(page: Page, { research = false } = {}) {
  await page.getByText('I am 18 or older.').click();
  await page.getByText('I am the parent or legal guardian').click();
  if (research) await page.getByText('Join the pilot research').click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Who will you play with?' })).toBeVisible();
}

export async function addChild(page: Page, nickname: string, month = 'Mar', year = '2023') {
  await page.getByLabel('nickname').fill(nickname);
  await page.getByLabel('Birth month').selectOption({ label: month });
  await page.getByLabel('Birth year').selectOption({ label: year });
  await page.getByRole('button', { name: 'Add child' }).click();
  await expect(page.getByRole('heading', { name: 'All set!' })).toBeVisible();
}

/** A signed-in parent with one child, on Today. */
export async function setUpFamily(page: Page, { research = false } = {}) {
  await createAccount(page);
  await giveConsent(page, { research });
  await addChild(page, 'Chiku');
  await page.getByRole('button', { name: 'Start Day 1' }).click();
  await expect(page).toHaveURL(/\/today$/);
}

/** From Today: opens today's game. Returns the child's id. */
export async function openTodaysGame(page: Page): Promise<string> {
  await page.getByRole('link', { name: 'Let’s play' }).click();
  await expect(page).toHaveURL(/\/play\//);
  const id = /\/play\/([^/]+)\//.exec(page.url())?.[1];
  if (!id) throw new Error(`No child id in ${page.url()}`);
  return id;
}

export async function saveTheGame(page: Page) {
  await page.getByRole('button', { name: 'We played!' }).click();
  await page.getByRole('button', { name: 'The full game' }).click();
  await expect(page.getByText(/is saved\. Three quick taps/)).toBeVisible();
}

/** Makes this browser's demo account a founder, as an entry in the admins table does on the real site. */
export async function beFounder(page: Page) {
  await page.addInitScript(() => localStorage.setItem('playgrow-demo-founder', '1'));
}
