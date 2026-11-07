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
import { type Site, startSite } from './site';

test.beforeEach(async ({ page }) => {
  await freezeDate(page);
});

async function finishTodaysGame(page: Parameters<typeof saveTheGame>[0]) {
  await openTodaysGame(page);
  await saveTheGame(page);
  await page.getByRole('button', { name: 'Just right' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
}

test('the youngest age group gets the first parent tip too', async ({ page }) => {
  await createAccount(page);
  await giveConsent(page);
  await addChild(page, 'Chiku', 'Mar', '2024');
  await page.getByRole('button', { name: 'Start Day 1' }).click();
  await finishTodaysGame(page);
  await expect(page.getByText('The 5 Play Rules')).toBeVisible();
});

test('tips stay in Moments, and later ones stay hidden', async ({ page }) => {
  await setUpFamily(page);

  await page.goto('/moments');
  await expect(page.getByText('Your first one-minute tip arrives after Day 1')).toBeVisible();

  await page.goto('/today');
  await finishTodaysGame(page);
  await page.getByRole('button', { name: 'See you tomorrow' }).click();
  await expect(page).toHaveURL(/\/today$/);

  await page.getByRole('link', { name: 'All your tips' }).click();
  await expect(page).toHaveURL(/\/moments$/);
  const tips = page.getByRole('region', { name: 'Tips for you' });
  await tips.getByText('The 5 Play Rules').click();
  await expect(tips.getByText('Follow their lead')).toBeVisible();
  await expect(tips.getByText('Busy Parent SOS')).toBeHidden();
  // No recording yet: the text is enough, with no broken player.
  await expect(tips.getByRole('button', { name: 'Listen to this tip' })).toBeHidden();
});

test('the waiting day on the week card shows its number once', async ({ page }) => {
  await setUpFamily(page);
  await finishTodaysGame(page);
  await page.getByRole('button', { name: 'See you tomorrow' }).click();
  const waiting = page.getByText(/Day 2.*\(tomorrow\)/).locator('..');
  await expect(waiting).toBeVisible();
  const label = await waiting.locator('span').last().textContent();
  expect(label?.trim()).toBe('2');
  await expect(waiting.locator('svg')).toHaveCount(1);
});

test.describe('voice note check on the dashboard', () => {
  test('lists every missing recording', async ({ page }) => {
    await setUpFamily(page);
    await beFounder(page);
    await page.goto('/admin/tools');
    await page.getByRole('button', { name: 'Check recordings' }).click();
    await expect(page.getByText('0 of 184 recordings found')).toBeVisible({ timeout: 20_000 });
    const missing = page.locator('details', { hasText: 'Missing (184)' });
    await missing.locator('summary').click();
    await expect(missing).toContainText('P-A-01-hi.mp3');
    await expect(missing).toContainText('ML01-en.mp3');
  });
});

test.describe('once recordings exist', () => {
  // Replaces the shared site with one that serves audio files.
  const withAudio = test.extend<object, { site: Site }>({
    site: [
      // biome-ignore lint/correctness/noEmptyPattern: Playwright requires a destructuring pattern here
      async ({}, use) => {
        const site = await startSite({ audio: true });
        await use(site);
        await site.stop();
      },
      { scope: 'worker' },
    ],
  });

  withAudio('the check finds them all, and tips can be heard', async ({ page }) => {
    await setUpFamily(page);
    await beFounder(page);
    await page.goto('/admin/tools');
    await page.getByRole('button', { name: 'Check recordings' }).click();
    await expect(page.getByText('184 of 184 recordings found')).toBeVisible({ timeout: 20_000 });

    await page.goto('/today');
    await finishTodaysGame(page);
    await expect(page.getByRole('button', { name: 'Listen to this tip' })).toBeVisible();
    await page.getByRole('button', { name: 'See you tomorrow' }).click();

    await freezeDate(page, DAY_TWO);
    await page.goto('/moments');
    const tips = page.getByRole('region', { name: 'Tips for you' });
    await tips.getByText('The 5 Play Rules').click();
    await expect(tips.getByRole('button', { name: 'Listen to this tip' })).toBeVisible();
    const src = await tips.locator('audio').getAttribute('src');
    expect(src).toMatch(/ML01-(hi|en)\.mp3$/);
  });
});
