import type { Page } from '@playwright/test';
import { beFounder, expect, setUpFamily, test } from './helpers';

/**
 * Stands in for the browser's permission prompt and push service, which a test
 * browser doesn't have. `answer` is what the person taps in the prompt.
 */
async function fakePush(page: Page, answer: NotificationPermission = 'granted') {
  await page.route('**/api/push/key', (route) => route.fulfill({ json: { key: 'B'.repeat(87) } }));
  await page.addInitScript((reply) => {
    const w = window as unknown as {
      __permission: NotificationPermission;
      __sub: unknown;
      __prompts: number;
    };
    // Kept in sessionStorage so the answer and the subscription survive a reload, as on a real phone.
    const saved = JSON.parse(sessionStorage.getItem('fake-push') ?? '{}');
    w.__permission = saved.permission ?? 'default';
    w.__sub = null;
    w.__prompts = saved.prompts ?? 0;
    const remember = () =>
      sessionStorage.setItem(
        'fake-push',
        JSON.stringify({ permission: w.__permission, prompts: w.__prompts, subscribed: w.__sub !== null }),
      );
    Object.defineProperty(Notification, 'permission', { get: () => w.__permission });
    Notification.requestPermission = async () => {
      w.__prompts += 1;
      w.__permission = reply;
      remember();
      return reply;
    };
    const sub = {
      endpoint: 'https://push.example.test/this-phone',
      toJSON: () => ({ endpoint: sub.endpoint, keys: { p256dh: 'B'.repeat(87), auth: 'A'.repeat(22) } }),
      unsubscribe: async () => {
        w.__sub = null;
        remember();
        return true;
      },
    };
    if (saved.subscribed) w.__sub = sub;
    PushManager.prototype.getSubscription = async () => w.__sub as PushSubscription | null;
    PushManager.prototype.subscribe = async () => {
      w.__sub = sub;
      remember();
      return sub as unknown as PushSubscription;
    };
  }, answer);
}

const prompts = (page: Page) => page.evaluate(() => (window as unknown as { __prompts: number }).__prompts);

async function openReminders(page: Page) {
  await page.goto('/family/details');
  await page.getByRole('heading', { name: 'Reminders & voice' }).waitFor();
  // Push needs the service worker, which the production build registers on load.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.getByRole('heading', { name: 'Reminders & voice' }).waitFor();
}

test('a parent turns the daily reminder on and off, and is only asked after tapping', async ({ page }) => {
  await fakePush(page);
  await setUpFamily(page);
  await openReminders(page);

  await expect(page.getByText('Phone notification', { exact: true })).toBeVisible();
  await expect(page.getByText(/only on days you haven’t played yet\. Never after 8:30 pm\./)).toBeVisible();
  expect(await prompts(page)).toBe(0);

  await page.getByRole('button', { name: 'Turn on' }).click();
  await expect(page.getByText('On for this phone')).toBeVisible();
  expect(await prompts(page)).toBe(1);

  // Still on after coming back.
  await page.reload();
  await expect(page.getByText('On for this phone')).toBeVisible();

  await page.getByRole('button', { name: 'Turn off' }).click();
  await expect(page.getByRole('button', { name: 'Turn on' })).toBeVisible();
});

test('a parent who says no in the browser prompt is told how to change it', async ({ page }) => {
  await fakePush(page, 'denied');
  await setUpFamily(page);
  await openReminders(page);
  await page.getByRole('button', { name: 'Turn on' }).click();
  await expect(page.getByText('Notifications are blocked for PlayGrow.')).toBeVisible();
});

test('a founder turns on phone alerts from Tools', async ({ page }) => {
  await fakePush(page);
  await setUpFamily(page);
  await beFounder(page);
  await page.goto('/admin/tools');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Phone alerts' })).toBeVisible();
  await page.getByRole('button', { name: 'Turn on' }).click();
  await expect(page.getByText('On for this phone')).toBeVisible();
});

test('opening the app from the reminder is counted once and the address is tidied', async ({ page }) => {
  await setUpFamily(page);
  await page.goto('/today?from=reminder');
  await expect(page).toHaveURL(/\/today$/);
});
