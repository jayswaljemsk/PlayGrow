import { expect, setUpFamily, test } from './helpers';

// Family shows how to install PlayGrow, or that it already is.

test('in a browser with no install button, Family shows how to install', async ({ page }) => {
  await setUpFamily(page);
  await page.goto('/family');
  await page.getByRole('button', { name: /Install the app/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Install PlayGrow' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText('Add to Home screen')).toBeVisible();
});

test('where the browser can install, one tap asks it, and then Family says installed', async ({ page }) => {
  await setUpFamily(page);
  await page.goto('/family');
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt') as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: string }>;
    };
    event.prompt = async () => {
      (window as unknown as { asked: boolean }).asked = true;
    };
    event.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(event);
  });
  await page.getByRole('button', { name: /Install the app/ }).click();
  await expect(page.getByText('PlayGrow is being added to your home screen')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { asked?: boolean }).asked)).toBe(true);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await expect(page.getByText('App installed')).toBeVisible();
  await expect(page.getByRole('button', { name: /Install the app/ })).toHaveCount(0);

  // Still known after a reload in the browser on the same phone.
  await page.reload();
  await expect(page.getByText('Open PlayGrow from your home screen for the full app.')).toBeVisible();
});

test('opened as the installed app, Family says so', async ({ page }) => {
  // An app opened from the home screen, the way iPhones report it.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
  });
  await setUpFamily(page);
  await page.goto('/family');
  await expect(page.getByText('App installed')).toBeVisible();
  await expect(page.getByText('You’re using PlayGrow as an app on this phone.')).toBeVisible();
});
