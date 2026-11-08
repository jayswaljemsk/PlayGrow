import type { Page } from '@playwright/test';
import { addChild, createAccount, expect, giveConsent, setUpFamily, test } from './helpers';

const currentBox = (page: Page) => page.getByLabel('Current password', { exact: true });
const newBox = (page: Page) => page.getByLabel('New password', { exact: true });
const save = (page: Page) => page.getByRole('button', { name: 'Save new password' });

/** The demo store fails its next saves, as the real one does with no signal. */
const failSaves = (page: Page) => page.evaluate(() => sessionStorage.setItem('playgrow-demo-fail', '1'));
const allowSaves = (page: Page) => page.evaluate(() => sessionStorage.removeItem('playgrow-demo-fail'));
const NO_INTERNET = 'No internet connection. Please try again.';

async function openChangePassword(page: Page) {
  await page.getByRole('button', { name: /Change password/ }).click();
  await expect(page.getByRole('heading', { name: 'Change your password' })).toBeVisible();
}

test.describe('changing the password while signed in', () => {
  test.beforeEach(async ({ page }) => {
    await setUpFamily(page);
    await page.goto('/family/account');
    await openChangePassword(page);
  });

  test('saves a new password and stays signed in', async ({ page }) => {
    await currentBox(page).fill('a short test sentence');
    await newBox(page).fill('a brand new sentence');
    await save(page).click();
    await expect(page.getByText('Your password is changed')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Change your password' })).toBeHidden();
    await expect(page).toHaveURL(/\/family\/account$/);
  });

  test('checks what the parent typed before trying to save', async ({ page }) => {
    await newBox(page).fill('a brand new sentence');
    await save(page).click();
    await expect(page.getByText('Please type your current password.')).toBeVisible();

    await currentBox(page).fill('a short test sentence');
    await newBox(page).fill('short');
    await save(page).click();
    await expect(page.getByText('Please use at least 8 characters for your new password.')).toBeVisible();

    await newBox(page).fill('a short test sentence');
    await save(page).click();
    await expect(page.getByText('Your new password must be different from your current one.')).toBeVisible();
  });

  test('a failed save explains why and can be tried again', async ({ page }) => {
    await failSaves(page);
    await currentBox(page).fill('a short test sentence');
    await newBox(page).fill('a brand new sentence');
    await save(page).click();
    await expect(page.getByText(NO_INTERNET)).toBeVisible();

    await allowSaves(page);
    await save(page).click();
    await expect(page.getByText('Your password is changed')).toBeVisible();
  });

  test('forgetting the current password sends a reset link to the account email', async ({ page }) => {
    await page.getByRole('button', { name: 'Forgot your current password?' }).click();
    await expect(page.getByText('We sent a reset link to parent@example.test.')).toBeVisible();
  });

  test('passwords can be shown one at a time, and are forgotten when the sheet closes', async ({ page }) => {
    await currentBox(page).fill('a short test sentence');
    await page.getByRole('button', { name: 'Show current password' }).click();
    await expect(currentBox(page)).toHaveAttribute('type', 'text');
    await expect(newBox(page)).toHaveAttribute('type', 'password');

    await page.keyboard.press('Escape');
    await openChangePassword(page);
    await expect(currentBox(page)).toHaveValue('');
    await expect(currentBox(page)).toHaveAttribute('type', 'password');
  });
});

test.describe('when a save fails', () => {
  test('removing a child explains why, keeps the child, and can be tried again', async ({ page }) => {
    await setUpFamily(page);
    await page.goto('/family/children');
    await failSaves(page);
    await page.getByRole('button', { name: 'Remove Chiku' }).click();
    const sheet = page.getByRole('dialog');
    await sheet.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(sheet.getByText(NO_INTERNET)).toBeVisible();

    await sheet.getByRole('button', { name: 'Keep Chiku' }).click();
    await page.getByRole('button', { name: 'Remove Chiku' }).click();
    await expect(sheet.getByText(NO_INTERNET)).toBeHidden();

    await allowSaves(page);
    await sheet.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page).toHaveURL(/\/welcome$/);
  });

  test('downloading data explains why', async ({ page }) => {
    await setUpFamily(page);
    await page.goto('/family/privacy');
    await failSaves(page);
    await page.getByRole('button', { name: /Download my data/ }).click();
    await expect(page.getByText(NO_INTERNET)).toBeVisible();
  });

  test('removing a child during sign-up explains why', async ({ page }) => {
    await createAccount(page);
    await giveConsent(page);
    await addChild(page, 'Chiku');
    await failSaves(page);
    await page.getByRole('button', { name: 'Remove Chiku' }).click();
    await expect(page.getByText(NO_INTERNET)).toBeVisible();
    await expect(page.getByText('Chiku', { exact: true })).toBeVisible();
  });
});
