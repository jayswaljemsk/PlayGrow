import type { Page } from '@playwright/test';
import { addChild, expect, giveConsent, setUpFamily, test } from './helpers';

async function signUp(page: Page, name: string, email: string) {
  await page.goto('/auth?mode=signup');
  await page.getByRole('button', { name: 'Sign up with email' }).click();
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('a short test sentence');
  await page.getByRole('button', { name: 'Create account' }).click();
}

const exactHeading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });

test('a messy name and email are tidied when registering', async ({ page }) => {
  await signUp(page, '  pRiYa   sHARMA ', 'Parent@EXAMPLE.test');
  await expect(exactHeading(page, 'Namaste, Priya Sharma!')).toBeVisible();

  await giveConsent(page);
  await addChild(page, 'cHIKU');
  await page.getByRole('button', { name: 'Start Day 1' }).click();
  await page.goto('/family/children');
  await expect(page.getByText('parent@example.test').locator('visible=true').first()).toBeVisible();
  await expect(page.getByLabel('Your name')).toHaveValue('Priya Sharma');
  await expect(page.getByText('Chiku', { exact: true }).locator('visible=true').first()).toBeVisible();
});

test('signing in works however the email is typed', async ({ page }) => {
  await setUpFamily(page);
  await page.goto('/family/account');
  await page.getByRole('button', { name: /Sign out/ }).click();
  await expect(page.getByRole('heading', { name: /One small game a day/ })).toBeVisible();

  await page.goto('/auth');
  await page.getByLabel('Email').fill('  PARENT@Example.TEST ');
  await page.getByLabel('Password', { exact: true }).fill('a short test sentence');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/today$/);
});

test.describe('in family settings', () => {
  test('a name is tidied on saving, and the form doesn’t then look unsaved', async ({ page }) => {
    await setUpFamily(page);
    await page.goto('/family/children');
    const name = page.getByLabel('Your name');
    await name.fill('MEERA devi');
    await page.getByRole('button', { name: 'Save name' }).click();
    await expect(page.getByText('Your name is saved')).toBeVisible();

    await expect(name).toHaveValue('Meera Devi');
    await expect(page.getByText('Unsaved changes')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Save name' })).toHaveCount(0);
    await page.reload();
    await expect(name).toHaveValue('Meera Devi');
  });

  test('retyping a saved name in other capitals changes nothing', async ({ page }) => {
    await setUpFamily(page);
    await page.goto('/family/children');
    await page.getByLabel('Your name').fill('PRIYA');
    await expect(page.getByText('Unsaved changes')).toHaveCount(0);
  });

  test('a child’s new nickname is tidied, and deliberate capitals are kept', async ({ page }) => {
    await setUpFamily(page);
    await page.goto('/family/children');
    await page.getByRole('button', { name: /Edit Chiku/ }).click();
    const box = page.getByRole('dialog').getByLabel('Nickname');
    await box.fill('mini');
    await page.getByRole('button', { name: 'Save nickname' }).click();
    await expect(page.getByRole('button', { name: /Edit Mini/ })).toBeVisible();

    await page.getByRole('button', { name: /Edit Mini/ }).click();
    await page.getByRole('dialog').getByLabel('Nickname').fill('JoJo');
    await page.getByRole('button', { name: 'Save nickname' }).click();
    await expect(page.getByRole('button', { name: /Edit JoJo/ })).toBeVisible();
  });
});

test('Hindi names are saved as typed', async ({ page }) => {
  await signUp(page, 'प्रिया', 'hindi@example.test');
  await expect(exactHeading(page, 'Namaste, प्रिया!')).toBeVisible();
});

test('a name that arrives from Google in capitals is tidied during setup', async ({ page }) => {
  // The demo signs in as one fixed Google account; this makes its name arrive untidy.
  await page.addInitScript(() => {
    if (localStorage.getItem('playgrow-demo-v1')) return;
    const id = 'google-parent';
    localStorage.setItem(
      'playgrow-demo-v1',
      JSON.stringify({
        currentEmail: 'meera@gmail.example',
        families: {
          'meera@gmail.example': {
            account: { id, email: 'meera@gmail.example', googleOnly: true },
            profile: { id, displayName: 'MEERA', language: 'hi', reminderTime: '18:30' },
            consents: [],
            children: [],
            plays: [],
            skips: [],
          },
        },
      }),
    );
  });
  await page.goto('/welcome');
  await giveConsent(page);
  await addChild(page, 'Chiku');
  await page.getByRole('button', { name: 'Start Day 1' }).click();
  await page.goto('/family/children');
  await expect(page.getByLabel('Your name')).toHaveValue('Meera');
});
