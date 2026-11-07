import type { Page } from '@playwright/test';
import { expect, freezeDate, setUpFamily, test } from './helpers';

// Problems found on real phone sizes: narrow, short and landscape.
const seedTwoChildren = async (page: Page) => {
  const email = 'meera@example.test';
  const data = {
    currentEmail: email,
    families: {
      [email]: {
        account: { id: 'fam-1', email },
        profile: { id: 'fam-1', displayName: 'Meera', language: 'en', reminderTime: '18:30' },
        consents: [{ policyVersion: '2026-11', pilotResearch: true, acceptedAt: '2026-11-01T09:00:00Z' }],
        children: [
          {
            id: 'c1',
            nickname: 'Chiku',
            birthYear: 2022,
            birthMonth: 3,
            band: 'C',
            createdAt: '2026-11-01T09:00:00Z',
          },
          {
            id: 'c2',
            nickname: 'Munni',
            birthYear: 2024,
            birthMonth: 1,
            band: 'A',
            createdAt: '2026-11-01T09:00:00Z',
          },
        ],
        plays: [],
        skips: [],
        joinedAt: '2026-11-01T09:00:00Z',
      },
    },
  };
  await page.addInitScript((d) => {
    if (!localStorage.getItem('playgrow-demo-v1'))
      localStorage.setItem('playgrow-demo-v1', JSON.stringify(d));
  }, data);
};

async function expectOnScreen(page: Page, name: string | RegExp) {
  const scope = page.getByRole('dialog');
  const box = await scope.getByRole('button', { name }).boundingBox();
  const height = page.viewportSize()?.height ?? 0;
  expect(box, String(name)).not.toBeNull();
  expect((box?.y ?? 0) + (box?.height ?? 0), String(name)).toBeLessThanOrEqual(height);
}

// biome-ignore lint/correctness/noEmptyPattern: Playwright requires a destructuring pattern here
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'phone', 'These sizes are set in the test');
});

for (const size of [
  { width: 667, height: 375 },
  { width: 320, height: 568 },
]) {
  test.describe(`at ${size.width}x${size.height}`, () => {
    test.use({ viewport: size });

    test('every step-by-step button stays on screen', async ({ page }) => {
      await freezeDate(page);
      await seedTwoChildren(page);
      await page.goto('/play/c1/1');
      await page.getByRole('button', { name: 'Step-by-step' }).last().click();
      const dialog = page.getByRole('dialog', { name: /step by step/ });
      await expect(dialog).toBeVisible();
      const next = dialog.getByRole('button', { name: 'Next' });
      while (await next.isVisible()) {
        await expectOnScreen(page, 'Previous step');
        await expectOnScreen(page, 'Phone-Down Mode');
        await expectOnScreen(page, 'Next');
        await next.click();
      }
      await expectOnScreen(page, 'We played!');
    });

    test('the way out of Phone-Down Mode stays on screen', async ({ page }) => {
      await freezeDate(page);
      await seedTwoChildren(page);
      await page.goto('/play/c1/1');
      await page.getByRole('button', { name: /Phone down/i }).click();
      await expect(page.getByRole('dialog', { name: 'Phone-Down Mode' })).toBeVisible();
      await expectOnScreen(page, 'Press and hold to come back');
    });
  });
}

test.describe('on a narrow phone', () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test('a brother or sister card fits on Today', async ({ page }) => {
    await freezeDate(page);
    await seedTwoChildren(page);
    await page.goto('/today');
    const card = page.getByRole('button', { name: /Munni.*Switch/ });
    await expect(card).toBeVisible();
    const box = await card.boundingBox();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(320);
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(extra).toBeLessThanOrEqual(0);
  });

  test('Privacy opens at the top from the landing page footer', async ({ page }) => {
    await page.goto('/');
    const link = page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' });
    await link.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
    await link.click();
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('Back from Privacy returns to where you were', async ({ page }) => {
    await page.goto('/');
    const link = page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' });
    await link.scrollIntoViewIfNeeded();
    await link.click();
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(link).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
  });
});

test('step-by-step takes keyboard focus, keeps it, and gives it back', async ({ page }) => {
  await freezeDate(page);
  await seedTwoChildren(page);
  await page.goto('/play/c1/1');
  const opener = page.getByRole('button', { name: 'Step-by-step' }).last();
  await opener.click();
  const dialog = page.getByRole('dialog', { name: /step by step/ });
  await expect(dialog).toBeFocused();
  for (let i = 0; i < 8; i += 1) {
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  }
  await page.getByRole('button', { name: 'Close step-by-step' }).click();
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('a mistyped email gets its own message and is not sent', async ({ page }) => {
  await page.goto('/auth');
  await page.getByLabel('Email').fill('not-an-email');
  await page.getByLabel('Password', { exact: true }).fill('a short test sentence');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('That email doesn’t look right')).toBeVisible();
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await expect(page.getByText('That email doesn’t look right')).toBeVisible();
  await expect(page.getByText('a reset link is on its way')).toBeHidden();
});

test('survey number buttons have their number in the middle', async ({ page }) => {
  await freezeDate(page);
  await setUpFamily(page, { research: true });
  await page.goto('/survey/baseline');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('button', { name: '3', exact: true })).toHaveCSS('text-align', 'center');
});

test('sharing a game still gives something to send when new tabs are blocked', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await freezeDate(page);
  await seedTwoChildren(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    window.open = () => null;
  });
  await page.goto('/play/c1/1');
  await page.getByRole('button', { name: 'Share with family' }).click();
  await expect(page.getByText('Game copied')).toBeVisible();
});
