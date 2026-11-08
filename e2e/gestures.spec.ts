import type { Page } from '@playwright/test';
import { beFounder, expect, setUpFamily, test } from './helpers';

// The app's own touch gestures on a phone: real touch events, sent the way a finger would.

// biome-ignore lint/correctness/noEmptyPattern: Playwright requires a destructuring pattern here
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'phone', 'Touch gestures are a phone feature');
});

async function drag(page: Page, from: [number, number], to: [number, number], ms = 280) {
  const cdp = await page.context().newCDPSession(page);
  const steps = 10;
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: from[0], y: from[1] }],
  });
  for (let i = 1; i <= steps; i += 1) {
    await page.waitForTimeout(ms / steps);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        { x: from[0] + ((to[0] - from[0]) * i) / steps, y: from[1] + ((to[1] - from[1]) * i) / steps },
      ],
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

const swipeLeft = (page: Page) => drag(page, [320, 420], [70, 430]);
const swipeRight = (page: Page) => drag(page, [70, 420], [320, 430]);

test('swiping moves between the tabs in order, and stops at the ends', async ({ page }) => {
  await setUpFamily(page);
  await page.goto('/today');
  await swipeRight(page);
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/today$/);

  for (const next of ['journey', 'moments', 'family']) {
    await swipeLeft(page);
    await expect(page).toHaveURL(new RegExp(`/${next}$`));
  }
  await swipeLeft(page);
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/family$/);

  await swipeRight(page);
  await expect(page).toHaveURL(/\/moments$/);
  // The page settles back fully, with no leftover offset.
  await expect
    .poll(() =>
      page
        .locator('main > div')
        .first()
        .evaluate((el) => (el as HTMLElement).style.transform),
    )
    .toBe('');
});

test('a short, slow nudge sideways stays on the same tab', async ({ page }) => {
  await setUpFamily(page);
  await page.goto('/journey');
  await drag(page, [250, 420], [210, 424], 900);
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/journey$/);
});

test('swipes are ignored while a sheet is open, and on a game page', async ({ page }) => {
  await setUpFamily(page);
  await page.goto('/today');
  await page.getByRole('button', { name: 'Not today' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await swipeLeft(page);
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/today$/);
  await page.keyboard.press('Escape');

  await page.getByRole('link', { name: /Let.s play/ }).click();
  await expect(page).toHaveURL(/\/play\//);
  await swipeLeft(page);
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/play\//);
});

test('pulling down from the top refreshes inside the app', async ({ page }) => {
  await setUpFamily(page);
  await page.goto('/journey');
  // The browser's own pull-to-refresh is switched off.
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overscrollBehaviorY)).toBe(
    'none',
  );

  const status = page.getByRole('status').filter({ hasText: 'Refreshing' });
  await drag(page, [200, 200], [205, 260]);
  await page.waitForTimeout(300);
  await expect(status).toHaveCount(0);

  await drag(page, [200, 200], [205, 520]);
  await expect(status).toHaveCount(1);
  await expect(status).toHaveCount(0, { timeout: 5_000 });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('a long press does not select text or open the browser menu, but typing still works', async ({
  page,
}) => {
  await setUpFamily(page);
  await page.goto('/family/details');
  await page.getByRole('heading', { name: 'Reminders & voice' }).waitFor();
  const styles = await page.evaluate(() => ({
    body: getComputedStyle(document.body).userSelect,
    input: getComputedStyle(document.querySelector('input') as Element).userSelect,
  }));
  expect(styles.body).toBe('none');
  expect(styles.input).not.toBe('none');

  const blocked = await page.evaluate(() => {
    const menuOn = (el: Element) => {
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    };
    return {
      text: menuOn(document.querySelector('h1') as Element),
      input: menuOn(document.querySelector('input') as Element),
    };
  });
  expect(blocked).toEqual({ text: true, input: false });
});

test('the page behind a sheet stays still', async ({ page }) => {
  await setUpFamily(page);
  await page.goto('/today');
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.evaluate(() => window.scrollTo(0, 400));
  const before = await page.evaluate(() => window.scrollY);
  // Pressed in place: a normal click would scroll the button into view first.
  await page.getByRole('button', { name: 'Not today' }).evaluate((b) => (b as HTMLElement).click());
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe('hidden');

  await drag(page, [200, 150], [200, 60]);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).not.toBe('hidden');
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

test('a swipe can start on a button, like the theme picker on Family', async ({ page }) => {
  await setUpFamily(page);
  await page.goto('/family');
  const button = page.getByRole('button', { name: 'Light', exact: true });
  await button.scrollIntoViewIfNeeded();
  const box = await button.boundingBox();
  if (!box) throw new Error('No theme button');
  const y = box.y + box.height / 2;
  await drag(page, [70, y], [330, y + 4]);
  await expect(page).toHaveURL(/\/moments$/);
});

test('topic pages under Family are not swiped away, so their forms are safe', async ({ page }) => {
  await setUpFamily(page);
  await page.goto('/family/details');
  await drag(page, [330, 420], [70, 424]);
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/family\/details$/);
});

test('the tab bar stays in place while a page is dragged, and the screen never gets wider', async ({
  page,
}) => {
  await setUpFamily(page);
  await page.goto('/journey');
  const bar = page.getByRole('navigation', { name: 'Main' });
  const before = await bar.boundingBox();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 330, y: 420 }] });
  for (let x = 320; x >= 150; x -= 17) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: 422 }] });
  }
  const during = await bar.boundingBox();
  const wider = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
  expect(during).toEqual(before);
  expect(wider).toBeLessThanOrEqual(0);
  await expect(page).toHaveURL(/\/moments$/);
  await expect(bar).toBeInViewport();
  // The slide tidies up after itself.
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.slide ?? 'none')).toBe('none');
});

/** Counts each time a page's own entrance animation starts, from now on. */
async function countPageEntrances(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { entrances: number };
    w.entrances = 0;
    document.addEventListener(
      'animationstart',
      (e) => {
        if (e.target instanceof Element && e.target.matches('main > div')) w.entrances += 1;
      },
      true,
    );
  });
  return () => page.evaluate(() => (window as unknown as { entrances: number }).entrances);
}

test('a tab arrives once: no second slide after a swipe, a tab press or a refresh', async ({ page }) => {
  await setUpFamily(page);
  await page.goto('/today');
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.waitForTimeout(500);
  const entrances = await countPageEntrances(page);

  await swipeLeft(page);
  await expect(page).toHaveURL(/\/journey$/);
  // Past the moment the paired slide tidies up (0.7 s), when the old bug replayed it.
  await page.waitForTimeout(1200);
  expect(await entrances()).toBe(0);

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Moments' }).click();
  await expect(page).toHaveURL(/\/moments$/);
  await page.waitForTimeout(1200);
  expect(await entrances()).toBe(0);

  // A refresh re-draws the shell; the page must not fade in again.
  const status = page.getByRole('status').filter({ hasText: 'Refreshing' });
  await drag(page, [200, 200], [205, 520]);
  await expect(status).toHaveCount(1);
  await expect(status).toHaveCount(0, { timeout: 5_000 });
  await page.waitForTimeout(400);
  expect(await entrances()).toBe(0);
});

test('a Family topic page still slides in, once', async ({ page }) => {
  await setUpFamily(page);
  await page.goto('/family');
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.waitForTimeout(500);
  const entrances = await countPageEntrances(page);
  await page.getByRole('link', { name: /Reminders & voice/ }).click();
  await expect(page).toHaveURL(/\/family\/details$/);
  await page.waitForTimeout(1200);
  expect(await entrances()).toBe(1);
});

test('founders can swipe between the portal tabs too', async ({ page }) => {
  await setUpFamily(page);
  await beFounder(page);
  await page.goto('/admin');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await swipeLeft(page);
  await expect(page).toHaveURL(/\/admin\/families$/);
  await swipeLeft(page);
  await expect(page).toHaveURL(/\/admin\/round$/);
  await swipeRight(page);
  await expect(page).toHaveURL(/\/admin\/families$/);
});

test('pressing the tab you are on takes you back to the top', async ({ page }) => {
  await setUpFamily(page);
  await page.goto('/journey');
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.evaluate(() => window.scrollTo(0, 900));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500);

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Journey' }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page).toHaveURL(/\/journey$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();

  // Pressing a different tab still switches tabs.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Moments' }).click();
  await expect(page).toHaveURL(/\/moments$/);
});
